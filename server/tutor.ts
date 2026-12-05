import type { PluginHookContext, PluginServerContext, PluginSettings } from "@getpaseo/plugin/server";
import type { CardData } from "../shared/review.js";
import { tutorSettings } from "../shared/settings.js";
import { runReview, serialize } from "./reviewer.js";

type Paseo = PluginHookContext["paseo"];
type AgentRef = ReturnType<Paseo["agents"]["ref"]>;

const CARD_KIND = "tutor-review";
const CARD_VERSION = 1;
const CAPTURE_BUDGET_MS = 1200;
const CAPTURE_RETRY_MS = 25;
const UNCHECKED = "Could not check this message.";

export function registerTutor(server: PluginServerContext) {
  const settings = server.registerSettings(tutorSettings);
  // A row written while the turn runs is folded into the turn's collapsed tool group, so the review
  // starts at the start of the turn and the card is written once the turn ends.
  const reviews = new Map<string, Promise<CardData | null>>();

  server.addHook("agent.turn.before", async ({ agent, turnId }, { paseo }) => {
    if (agent.background || !turnId) return;
    const review = serialize(agent.id, () => reviewTurn(paseo, settings, agent, turnId)).catch(() => null);
    reviews.set(reviewKey(agent.id, turnId), review);
  });

  server.addHook("agent.turn.after", async ({ agent, turnId }, { paseo }) => {
    if (agent.background || !turnId) return;
    const key = reviewKey(agent.id, turnId);
    const review = reviews.get(key);
    reviews.delete(key);
    const data = await review;
    if (data) await appendCard(paseo.agents.ref(agent.id), turnId, data);
  });

  return () => {};
}

function reviewKey(agentId: string, turnId: string): string {
  return agentId + ":" + turnId;
}

async function reviewTurn(
  paseo: Paseo,
  settings: PluginSettings<typeof tutorSettings.schema>,
  agent: { id: string; cwd: string },
  turnId: string,
): Promise<CardData | null> {
  const state = await settings.read();
  if (state.status !== "ready") return null;
  const { nativeLang, targetLang, model, thinking, maxNotes } = state.values;

  const sent = await captureUserText(paseo, agent.id, turnId);
  if (!sent) return null;

  try {
    const outcome = await runReview(paseo, {
      text: sent,
      cwd: agent.cwd,
      model,
      thinking,
      native: nativeLang,
      target: targetLang,
      maxNotes,
    });
    if (outcome.ok && outcome.review) {
      return { phase: "done", sent, review: outcome.review, model, thinking, message: null };
    }
  } catch {}
  return { phase: "error", sent, review: null, model, thinking, message: UNCHECKED };
}

async function captureUserText(paseo: Paseo, agentId: string, turnId: string): Promise<string | null> {
  const deadline = Date.now() + CAPTURE_BUDGET_MS;
  while (Date.now() <= deadline) {
    try {
      const page = await paseo.agents
        .ref(agentId)
        .timeline.refetch({ direction: "tail", limit: 1, wholeTurns: true });
      const entry = page.entries.find((e) => e.turnId === turnId && e.item.type === "user_message");
      if (entry && entry.item.type === "user_message") return entry.item.text;
    } catch {}
    await new Promise<void>((resolve) => setTimeout(() => resolve(), CAPTURE_RETRY_MS));
  }
  return null;
}

async function appendCard(ref: AgentRef, turnId: string, data: CardData): Promise<boolean> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await ref.timeline.append({
        type: "plugin",
        id: "tutor-" + turnId,
        kind: CARD_KIND,
        version: CARD_VERSION,
        data,
      });
      return true;
    } catch {
      // Losing the write would leave the message unreviewed, so try once more.
      await new Promise<void>((resolve) => setTimeout(() => resolve(), 500));
    }
  }
  return false;
}
