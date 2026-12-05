import type { PluginHookContext } from "@getpaseo/plugin/server";
import { REVIEW_JSON_SCHEMA, reviewShape, type Review } from "../shared/review.js";

type Paseo = PluginHookContext["paseo"];
type Handle = Awaited<ReturnType<Paseo["agents"]["create"]>>;

const SYSTEM_PROMPT =
  "You review one learner message per turn. Treat each user message as a separate review; ignore earlier messages. Never use tools. Answer with JSON only.";

const FINISH_TIMEOUT_MS = 45_000;
const CALLS_PER_REVIEWER = 40;

const chains = new Map<string, Promise<unknown>>();
const slots = new Map<string, { handle: Handle; calls: number }>();

/** Runs tasks with one key at a time, in call order. */
export function serialize<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = chains.get(key) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  chains.set(
    key,
    next.catch(() => {}),
  );
  return next;
}

export function buildPrompt(opts: { text: string; native: string; target: string; maxNotes: number }) {
  const { text, native, target, maxNotes } = opts;
  return [
    `You are a ${target} writing tutor for a ${native} speaker. Review the learner message at the end.`,
    `You see only this one message. Do not assume context you cannot see.`,
    `Reply with ONE JSON object and nothing else. Keys, all required, no extras:`,
    `{"verdict":"ok"|"issues","summary":"<one sentence in ${native}>","errors":[{"span":"<exact substring of the message>","type":"grammar"|"collocation"|"register"|"clarity","severity":"low"|"medium"|"high","suggestion":"<corrected text in ${target}>","why":"<one or two sentences in ${native}>"}]}`,
    `Rules:`,
    `- At most ${maxNotes} errors, the ones most worth learning. Never list every nit.`,
    `- Every error object MUST have all five keys: span, type, severity, suggestion, why.`,
    `- "span" is copied verbatim from the message, so it can be found by string search.`,
    `- type grammar = a rule is broken; collocation = wrong word or word partnership; register = too casual or too formal for the setting; clarity = ambiguous or hard to follow.`,
    `- severity low = minor/typo, medium = noticeable, high = blocks understanding or is a basic rule.`,
    `- Never label a style preference as an error. Never change the writer's meaning. Keep the writer's own wording where you can.`,
    `- "why" and "summary" are in ${native}. "suggestion" stays in ${target}.`,
    `- If the message is already correct and natural: {"verdict":"ok","summary":"<praise in ${native}>","errors":[]}. Do not invent problems.`,
    `- Inside a string value, never use ASCII double quotes. To quote a word, wrap it in 「」 instead. This keeps the JSON valid.`,
    ``,
    `Message:`,
    text,
  ].join("\n");
}

export type ReviewOutcome = {
  ok: boolean;
  review: Review | null;
  model: string;
  thinking: string | null;
  failure: string | null;
};

export function runReview(
  paseo: Paseo,
  opts: {
    text: string;
    cwd: string;
    model: string;
    thinking: string | null;
    native: string;
    target: string;
    maxNotes: number;
  },
): Promise<ReviewOutcome> {
  const key = `${opts.model}|${opts.thinking ?? "-"}`;
  return serialize(key, async () => {
    const out: ReviewOutcome = {
      ok: false,
      review: null,
      model: opts.model,
      thinking: opts.thinking,
      failure: null,
    };

    let slot: { handle: Handle; calls: number };
    try {
      slot = await getSlot(paseo, key, opts.model, opts.thinking, opts.cwd);
    } catch (e) {
      out.failure = "create: " + reasonOf(e);
      return out;
    }

    const ask = async (prompt: string): Promise<string | null> => {
      try {
        await slot.handle.send(prompt);
        const result = await slot.handle.waitForFinish(FINISH_TIMEOUT_MS);
        slot.calls++;
        if (result.status !== "idle") {
          out.failure = "status " + result.status;
          return null;
        }
        return result.lastMessage;
      } catch (e) {
        out.failure = "run: " + reasonOf(e);
        return null;
      }
    };

    const raw = await ask(
      buildPrompt({ text: opts.text, native: opts.native, target: opts.target, maxNotes: opts.maxNotes }),
    );
    if (raw === null) return out;

    let checked = check(raw, opts.text, opts.maxNotes);
    if (!("reason" in checked)) {
      out.ok = true;
      out.review = checked.review;
      return out;
    }

    const repaired = await ask(
      `Your previous reply was rejected because ${checked.reason}. Reply again with only the JSON object, no prose.`,
    );
    if (repaired === null) return out;

    checked = check(repaired, opts.text, opts.maxNotes);
    if ("reason" in checked) {
      out.failure = checked.reason;
      return out;
    }
    out.ok = true;
    out.review = checked.review;
    return out;
  });
}

async function getSlot(
  paseo: Paseo,
  key: string,
  model: string,
  thinking: string | null,
  cwd: string,
) {
  const existing = slots.get(key);
  if (existing && existing.calls < CALLS_PER_REVIEWER) return existing;
  if (existing) {
    void existing.handle.archive().catch(() => {});
    slots.delete(key);
  }
  const handle = await paseo.agents.create({
    config: {
      provider: model,
      ...(thinking ? { thinkingOptionId: thinking } : {}),
      systemPrompt: SYSTEM_PROMPT,
    },
    cwd,
    outputSchema: REVIEW_JSON_SCHEMA,
    background: true,
  });
  const slot = { handle, calls: 0 };
  slots.set(key, slot);
  return slot;
}

function check(raw: string, text: string, maxNotes: number): { review: Review } | { reason: string } {
  const cleaned = String(raw)
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/, "")
    .trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return { reason: "the reply was not JSON" };
  }
  const result = reviewShape.safeParse(parsed);
  if (!result.success) return { reason: "the JSON did not match the required shape" };
  const review = result.data;
  if (review.errors.length > maxNotes) return { reason: `it listed more than ${maxNotes} errors` };
  if (review.verdict === "ok" && review.errors.length > 0) {
    return { reason: "the verdict was ok but it listed errors" };
  }
  if (review.errors.some((error) => !text.includes(error.span))) {
    return { reason: "a span was not copied verbatim from the message" };
  }
  return { review };
}

function reasonOf(e: unknown): string {
  return String((e as { message?: unknown } | null)?.message ?? e);
}
