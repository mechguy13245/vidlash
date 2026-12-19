/**
 * Browser client for the generation API. Every call starts a durable job on
 * the server (Inngest) and polls it.
 */
import type { Brief, CaptionStyle, Character, Scene, Script, Voice } from "./types";
import type { ScriptRunOutput } from "@/lib/inngest/functions";
import type { SceneAsset } from "./assets";
import { lessonMessage, progressLabel } from "@/lib/lessons/messages";
import { hash } from "./hash";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status = 0,
    readonly code = "",
  ) {
    super(message);
  }
}

type RunStatus = {
  status: "queued" | "running" | "awaiting_input" | "done" | "failed";
  stage: string | null;
  progress: number;
  output: unknown;
  error: string | null;
};

function requestMessage(status: number, code?: string) {
  if (code === "insufficient_credits") return "You need more credits.";
  if (code === "assets_outdated") return "Update assets before exporting.";
  if (code === "cost_changed") return "The cost changed. Review the total and retry.";
  switch (status) {
    case 401: return process.env.NEXT_PUBLIC_VIDLASH_OFFLINE === "1"
      ? "Session expired. Reopen Studio."
      : "Session expired. Sign in again.";
    case 403: return "Reopen Studio in its own tab.";
    case 404: return "Project not found. Restart with your topic.";
    case 409: return "The draft changed. Check the latest version.";
    case 413: return "Use a shorter script or a smaller image.";
    case 400: case 422: return "Check the text and try again.";
    case 429: return "Too many requests. Wait a minute and retry.";
    default: return "Studio is unavailable. Try again shortly.";
  }
}

function validAssets(value: unknown): value is SceneAsset[] {
  return Array.isArray(value) && value.length > 0 && value.every(asset =>
    typeof asset?.sceneId === "string" && typeof asset.image === "string" &&
    Number.isFinite(asset.seconds) && Number.isFinite(asset.pauseAfterMs));
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function post<T>(url: string, body: unknown, key?: string): Promise<T> {
  const headers = new Headers({ "content-type": "application/json" });
  if (key) headers.set("Idempotency-Key", key);
  const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
  const json = (await res.json().catch((error) => {
    if (res.ok) throw error;
    return {};
  })) as T & { error?: string; code?: string };
  if (!res.ok) throw new ApiError(lessonMessage(json?.error, requestMessage(res.status, json?.code)), res.status, json?.code ?? "");
  return json;
}

/** Keep only an opaque key in this tab so a lost response can be retried even after reload. */
async function startRun<T>(url: string, body: unknown): Promise<T> {
  const slot = `vidlash:retry:${url}:${hash(JSON.stringify(body))}`;
  let key: string = crypto.randomUUID();
  try {
    key = sessionStorage.getItem(slot) || key;
    sessionStorage.setItem(slot, key);
  } catch { /* Private browsing may disable storage. In-call retries still share a key. */ }
  const forget = () => {
    try { sessionStorage.removeItem(slot); } catch { /* Storage is optional. */ }
  };
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await post<T>(url, body, key);
      const job = result as { runId?: string; unchanged?: boolean; scenes?: unknown };
      if (typeof job?.runId !== "string" || !job.runId || (job.unchanged && !validAssets(job.scenes))) {
        throw new ApiError("Missing confirmation.", 502);
      }
      forget();
      return result;
    } catch (error) {
      // An upstream 503 can arrive even after a run was accepted.
      if (error instanceof ApiError && error.status === 503 && error.code !== "not_dispatched") throw error;
      if (error instanceof ApiError && ![408, 500, 502, 504].includes(error.status)) {
        forget();
        throw error;
      }
      if (attempt === 0) await sleep(500);
    }
  }
  throw new ApiError("We couldn’t confirm your request. Retry with the same settings.");
}

async function poll(runId: string, onUpdate: (r: RunStatus) => void, timeoutMs = 20 * 60_000): Promise<RunStatus> {
  const started = Date.now();
  let delay = 800;
  let lastProgress = 0;
  while (Date.now() - started < timeoutMs) {
    let run: RunStatus | undefined;
    try {
      const res = await fetch(`/api/runs/${encodeURIComponent(runId)}`, { cache: "no-store", signal: AbortSignal.timeout(15000) });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (data?.id !== runId || !["queued", "running", "done", "failed"].includes(data.status) || !Number.isFinite(data.progress)) {
          // A bad gateway response is not proof that a paid run failed.
          throw new Error("Missing progress");
        }
        run = { ...data, stage: progressLabel(data.stage) };
      } else if (res.status < 500 && res.status !== 429) {
        throw new ApiError(requestMessage(res.status), res.status);
      }
    } catch (error) {
      if (error instanceof ApiError) throw error;
      // The job is durable. A transient connection loss only delays the next poll.
    }
    if (run) {
      lastProgress = run.progress;
      onUpdate(run);
      if (run.status === "done") return run;
      if (run.status === "failed") throw new ApiError(lessonMessage(run.error, "Couldn’t finish. Try again."));
    } else {
      onUpdate({ status: "running", stage: "Reconnecting", progress: lastProgress, output: null, error: null });
    }
    await sleep(delay);
    delay = Math.min(2500, delay * 1.25);
  }
  throw new ApiError("Generation is taking too long. Try again.");
}

export async function startScript(args: { projectId: string; brief: Brief; character: Character; voice: Voice }) {
  const { runId } = await startRun<{ runId: string }>("/api/scripts", { ...args, hookChoice: "auto" });
  return runId;
}

export async function waitForScript(runId: string, onStage: (stage: string) => void): Promise<Script> {
  const run = await poll(runId, (r) => onStage(r.stage ?? "queued"));
  const out = run.output as ScriptRunOutput;
  if (typeof out?.title !== "string" || !Array.isArray(out.scenes) || !out.scenes.length ||
      !out.scenes.every(scene => typeof scene?.scene_id === "string" && typeof scene.dialogue === "string" && typeof scene.visual_idea === "string")) {
    throw new ApiError("Incomplete script. Try again.");
  }
  return {
    runId,
    title: out.title,
    version: 1,
    scenes: out.scenes.map((s) => ({
      id: s.scene_id,
      dialogue: s.dialogue,
      visual: s.visual_idea,
      beat: s.beat,
      onScreenText: s.on_screen_text,
      emphasis: s.caption_emphasis,
      storyboard: s.storyboard,
      storyboardVisual: s.visual_idea,
      status: "idle",
      progress: 0,
    })),
  };
}

/** The storyboard row only applies while the visual cue is the one it was made for. */
export function sentStoryboard(s: Scene) {
  return s.storyboard && s.visual === s.storyboardVisual ? s.storyboard : null;
}

export type StartAssetsResult =
  | { unchanged: true; runId: string; scenes: SceneAsset[] }
  | { unchanged?: false; runId: string; charged: number; voices: number; images: number };

export async function startAssets(args: {
  projectId: string;
  character: Character;
  scenes: Scene[];
  fromRunId: string | null;
  scriptRunId?: string;
  expectedCost: number;
  redoImages?: string[];
  mode?: "changed" | "only-redo";
}): Promise<StartAssetsResult> {
  return startRun<StartAssetsResult>("/api/assets", {
    projectId: args.projectId,
    character: args.character,
    fromRunId: args.fromRunId,
    scriptRunId: args.scriptRunId,
    expectedCost: args.expectedCost,
    redoImages: args.redoImages ?? [],
    mode: args.mode ?? "changed",
    scenes: args.scenes.map((s) => ({ sceneId: s.id, dialogue: s.dialogue, visual: s.visual, storyboard: sentStoryboard(s) })),
  });
}

export async function waitForAssets(runId: string, onStage: (stage: string, progress: number) => void) {
  const run = await poll(runId, (r) => onStage(r.stage ?? "queued", r.progress));
  const scenes = (run.output as { scenes?: unknown })?.scenes;
  if (!validAssets(scenes)) throw new ApiError("Missing scene assets. Generate them again.");
  return scenes;
}

export async function startVideo(args: { projectId: string; assetsRunId: string; character: Character; scriptRunId?: string; captionStyle: CaptionStyle; scenes: Scene[] }) {
  const { runId } = await startRun<{ runId: string }>("/api/videos", {
    projectId: args.projectId,
    assetsRunId: args.assetsRunId,
    character: args.character,
    scriptRunId: args.scriptRunId,
    captionStyle: args.captionStyle,
    scenes: args.scenes.map((s) => ({
      sceneId: s.id,
      dialogue: s.dialogue,
      visual: s.visual,
      storyboard: sentStoryboard(s),
      onScreenText: s.onScreenText ?? "",
      emphasis: s.emphasis ?? [],
    })),
  });
  return runId;
}

export async function waitForVideo(runId: string, onStage: (stage: string, progress: number) => void) {
  const run = await poll(runId, (r) => onStage(r.stage ?? "queued", r.progress));
  const result = run.output as { videoUrl: string; posterUrl: string | null; seconds: number };
  if (typeof result?.videoUrl !== "string" || !/^(https:\/\/|\/api\/lessons\/)/.test(result.videoUrl)) {
    throw new ApiError("Video link unavailable. Check My videos.");
  }
  return result;
}

export async function rewriteScene(args: { projectId: string; sceneId: string; instruction: string; scenes: Scene[] }) {
  return post<{ scene: { dialogue: string; visual_idea: string; on_screen_text: string; caption_emphasis: string[] } }>(
    "/api/scenes/rewrite",
    {
      projectId: args.projectId,
      sceneId: args.sceneId,
      instruction: args.instruction,
      dialogues: args.scenes.map((s) => ({ sceneId: s.id, dialogue: s.dialogue })),
    },
  );
}

export type CreditPlanView = {
  id: string;
  name: string;
  priceUsd: number;
  credits: number;
  bonusPct: number;
  tag: string | null;
  centsPerCredit: number;
  videos60s: number;
};

export type PlansResponse = {
  usdPerCredit: number;
  costs: { script: number; voice: number; visuals: number; render: number; video60s: number };
  checkoutAvailable: boolean;
  plans: CreditPlanView[];
};

export async function getPlans(): Promise<PlansResponse> {
  const res = await fetch("/api/plans", { cache: "no-store" });
  if (!res.ok) throw new ApiError("Couldn't load plans.", res.status);
  return res.json();
}

/** Balance from the server ledger; null when signed out. */
export async function getCredits(): Promise<number | null> {
  const res = await fetch("/api/credits", { cache: "no-store" });
  if (res.status === 401) return null;
  if (!res.ok) throw new ApiError("Couldn't load credits.", res.status);
  const data = await res.json();
  if (!Number.isFinite(data?.balance)) throw new ApiError("Balance unavailable.");
  return data.balance as number;
}

export async function startCheckout(planId: string) {
  return post<{ checkoutUrl?: string }>("/api/credits/checkout", { planId });
}
