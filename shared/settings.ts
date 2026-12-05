import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";

export const tutorSettings = defineSettings({
  id: "tutor",
  scope: "host",
  version: 1,
  schema: z.object({
    nativeLang: z.string().default("中文"),
    targetLang: z.string().default("English"),
    model: z.string().default("pi/magpie/auto/deepseek-v4.1-flash"),
    thinking: z.string().default("max"),
    maxNotes: z.number().int().min(1).max(5).default(3),
  }),
});

export type TutorSettings = z.infer<typeof tutorSettings.schema>;
