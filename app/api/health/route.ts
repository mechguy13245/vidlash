import { canGenerate } from "@/lib/lessons/author";
import { isMockAI } from "@/lib/ai/claude";
import { hasFal } from "@/lib/media/fal";
import { hasElevenLabs } from "@/lib/media/tts";
import { usingMemoryStore } from "@/lib/server/store";

/** Report capabilities without exposing credentials or private library metadata. */
export async function GET() {
  const writer = canGenerate() ? "local" : "scripts-and-examples";
  const offline = process.env.VIDLASH_OFFLINE === "1";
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
      library: "sqlite",
      voice: offline ? "system" : hasElevenLabs() ? "elevenlabs" : "mock",
      visuals: offline ? "diagrams" : hasFal() ? "fal" : "mock",
      storage: cloud ? "cloudinary" : "local",
      jobs: offline
        ? "local"
        : process.env.INNGEST_DEV === "1" || !process.env.INNGEST_EVENT_KEY
          ? "inngest-dev"
          : "inngest-cloud",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
