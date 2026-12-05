import { z } from "zod";

export const reviewShape = z.object({
  verdict: z.enum(["ok", "issues"]),
  summary: z.string(),
  errors: z.array(
    z.object({
      span: z.string(),
      type: z.enum(["grammar", "collocation", "register", "clarity"]),
      severity: z.enum(["low", "medium", "high"]),
      suggestion: z.string(),
      why: z.string(),
    }),
  ),
});

export type Review = z.infer<typeof reviewShape>;

export const cardData = z.object({
  phase: z.enum(["pending", "done", "error"]),
  sent: z.string(),
  review: reviewShape.nullable(),
  model: z.string(),
  thinking: z.string().nullable(),
  message: z.string().nullable(),
});

export type CardData = z.infer<typeof cardData>;

/** Shape the reviewer agent is asked to answer with. */
export const REVIEW_JSON_SCHEMA = {
  type: "object",
  properties: {
    verdict: { type: "string", enum: ["ok", "issues"] },
    summary: { type: "string" },
    errors: {
      type: "array",
      maxItems: 5,
      items: {
        type: "object",
        properties: {
          span: { type: "string" },
          type: { type: "string", enum: ["grammar", "collocation", "register", "clarity"] },
          severity: { type: "string", enum: ["low", "medium", "high"] },
          suggestion: { type: "string" },
          why: { type: "string" },
        },
        required: ["span", "type", "severity", "suggestion", "why"],
        additionalProperties: false,
      },
    },
  },
  required: ["verdict", "summary", "errors"],
  additionalProperties: false,
};
