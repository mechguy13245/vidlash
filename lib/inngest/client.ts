import { Inngest } from "inngest";

/**
 * Locally, run the Inngest dev server (`npm run inngest:dev`) and set
 * INNGEST_DEV=1. In production set INNGEST_EVENT_KEY and INNGEST_SIGNING_KEY.
 */
export const inngest = new Inngest({ id: "vidlash" });

export const EVENTS = {
  scriptRequested: "vidlash/script.requested",
  hookSelected: "vidlash/hook.selected",
  assetsRequested: "vidlash/assets.requested",
  videoRequested: "vidlash/video.requested",
  lessonRequested: "vidlash/lesson.requested",
  teachingStudioRequested: "vidlash/teaching-studio.requested",
} as const;
