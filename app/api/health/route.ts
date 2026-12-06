import { isMockAI } from "@/lib/ai/claude";
import { hasFal } from "@/lib/media/fal";
import { hasElevenLabs } from "@/lib/media/tts";
import { usingMemoryStore } from "@/lib/server/store";

/** Which providers are live and which are mocked. No secrets are returned. */
export async function GET() {
  return Response.json({
    llm: isMockAI() ? "mock" : "claude",
    store: usingMemoryStore() ? "memory" : "postgres",
    voice: hasElevenLabs() ? "elevenlabs" : "mock",
    visuals: hasFal() ? "fal" : "mock",
    storage: process.env.CLOUDINARY_API_SECRET ? "cloudinary" : "none",
    jobs: process.env.INNGEST_DEV === "1" || !process.env.INNGEST_EVENT_KEY ? "inngest-dev" : "inngest-cloud",
  });
}
