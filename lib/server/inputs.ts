import { z } from "zod";

/** Request shapes shared by the API routes (mirrors lib/canvas/types.ts). */
export const BriefInput = z.object({
  topic: z.string().trim().min(3, "Give a topic of at least 3 characters").max(1000),
  duration: z.union([z.literal(30), z.literal(60)]),
  tone: z.enum(["funny", "eli5", "fast", "story"]),
  language: z.literal("en").default("en"),
});

export const CharacterInput = z.union([
  z.object({ kind: z.literal("preset"), presetId: z.string().max(40) }),
  z.object({
    kind: z.literal("custom"),
    name: z.string().max(60),
    image: z.string().max(8_000_000),
    consent: z.boolean(),
  }),
]);

export const VoiceInput = z.object({
  voiceId: z.string().max(40),
  speed: z.number().min(0.7).max(1.3),
  emotion: z.enum(["calm", "upbeat", "deadpan", "dramatic"]),
});

export const ProjectId = z.string().uuid();
