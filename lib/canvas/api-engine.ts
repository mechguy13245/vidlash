/**
 * Browser client for the generation API. Every call starts a durable job on
 * the server (Inngest) and polls it.
 */
import type { Brief, CaptionStyle, Character, Scene, Script, Voice } from "./types";
import type { ScriptRunOutput } from "@/lib/inngest/functions";
import type { SceneAsset } from "./assets";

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

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const json = (await res.json().catch(() => ({}))) as T & { error?: string; code?: string };
  if (!res.ok) throw new ApiError(json.error ?? `Request failed (${res.status})`, res.status, json.code ?? "");
  return json;
}

async function poll(runId: string, onUpdate: (r: RunStatus) => void, timeoutMs = 20 * 60_000): Promise<RunStatus> {
  const started = Date.now();
  let delay = 800;
  while (Date.now() - started < timeoutMs) {
    const res = await fetch(`/api/runs/${runId}`, { cache: "no-store" });
    if (!res.ok) throw new ApiError(res.status === 401 ? "Sign in to generate." : "Lost track of the job.");
    const run = (await res.json()) as RunStatus;
    onUpdate(run);
    if (run.status === "done") return run;
    if (run.status === "failed") throw new ApiError(run.error ?? "Generation failed.");
    await sleep(delay);
    delay = Math.min(2500, delay * 1.25);
  }
  throw new ApiError("Generation is taking too long. Try again.");
}

export async function generateScript(
  args: { projectId: string; brief: Brief; character: Character; voice: Voice },
  onStage: (stage: string) => void,
): Promise<Script> {
  const { runId } = await post<{ runId: string }>("/api/scripts", { ...args, hookChoice: "auto" });
  const run = await poll(runId, (r) => onStage(r.stage ?? "queued"));
  const out = run.output as ScriptRunOutput;
  return {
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
  | { unchanged: true; runId: string | null }
  | { unchanged?: false; runId: string; charged: number; voices: number; images: number };

export async function startAssets(args: {
  projectId: string;
  character: Character;
  scenes: Scene[];
  fromRunId: string | null;
  redoImages?: string[];
  mode?: "changed" | "only-redo";
}): Promise<StartAssetsResult> {
  return post<StartAssetsResult>("/api/assets", {
    projectId: args.projectId,
    character: args.character,
    fromRunId: args.fromRunId,
    redoImages: args.redoImages ?? [],
    mode: args.mode ?? "changed",
    scenes: args.scenes.map((s) => ({ sceneId: s.id, dialogue: s.dialogue, visual: s.visual, storyboard: sentStoryboard(s) })),
  });
}

export async function waitForAssets(runId: string, onStage: (stage: string, progress: number) => void) {
  const run = await poll(runId, (r) => onStage(r.stage ?? "queued", r.progress));
  return (run.output as { scenes: SceneAsset[] }).scenes;
}

export async function startVideo(args: { projectId: string; assetsRunId: string; captionStyle: CaptionStyle; scenes: Scene[] }) {
  const { runId } = await post<{ runId: string }>("/api/videos", {
    projectId: args.projectId,
    assetsRunId: args.assetsRunId,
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
  return run.output as { videoUrl: string; posterUrl: string | null; seconds: number };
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
  return ((await res.json()) as { balance: number }).balance;
}

export async function startCheckout(planId: string) {
  return post<{ checkoutUrl?: string }>("/api/credits/checkout", { planId });
}
