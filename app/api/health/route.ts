import { canGenerate } from "@/lib/lessons/author";
import { isMockAI } from "@/lib/ai/claude";
import { hasFal } from "@/lib/media/fal";
import { hasElevenLabs } from "@/lib/media/tts";
import { usingMemoryStore } from "@/lib/server/store";
import { hostedWriterAvailable } from "@/lib/lessons/hosted-writer";
import { lessonServicesConfigured } from "@/lib/lessons/service";
import { lessonRendererAvailable } from "@/lib/lessons/render-connected";
import { hostedNarrationMode, usesFalNarration } from "@/lib/media/hosted-narration";

/** Report capabilities without exposing credentials or private library metadata. */
export async function GET() {
  const writer = hostedWriterAvailable() ? "claude" : canGenerate() ? "local" : "scripts-and-examples";
  const offline = process.env.VIDLASH_OFFLINE === "1";
  const teaching = offline || process.env.VIDLASH_STUDIO_ENGINE === "teaching";
  const narration = hostedNarrationMode();
  const hasSandbox = !teaching && (await import("@/lib/media/render")).sandboxAvailable();
  const cloud =
    !offline &&
    process.env.VIDLASH_MEDIA_LIVE === "1" &&
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET;
  return Response.json(
    {
      lessonWriter: writer,
      offline,
      llm: offline ? writer : isMockAI() || !process.env.ANTHROPIC_API_KEY ? "mock" : "claude",
      store: usingMemoryStore() ? "memory" : "postgres",
      library: offline ? "sqlite" : usingMemoryStore() ? "unavailable" : "postgres",
      voice: teaching ? narration : hasElevenLabs() ? "elevenlabs" : "unavailable",
      ...(teaching && usesFalNarration() && { narrationProvider: "fal" }),
      visuals: teaching ? "diagrams" : hasFal() ? "fal" : "unavailable",
      storage: offline ? "local" : teaching ? "private-blob" : cloud ? "cloudinary" : "unavailable",
      studioEngine: teaching ? "teaching" : "cloud-media",
      studioAvailable: offline || (teaching
        ? lessonServicesConfigured() && lessonRendererAvailable() && hostedWriterAvailable() && narration !== "unavailable"
        : !!cloud && hasElevenLabs() && hasFal() && !isMockAI() && hasSandbox),
      jobs: offline
        ? "local"
        : process.env.INNGEST_DEV === "1" || !process.env.INNGEST_EVENT_KEY
          ? "inngest-dev"
          : "inngest-cloud",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
