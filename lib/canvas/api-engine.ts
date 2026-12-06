/**
 * Browser client for the generation API. Every call starts a durable job on
 * the server (Inngest) and polls it.
 */
import type { Brief, CaptionStyle, Character, Scene, Script, Voice } from "./types";
import type { ScriptRunOutput } from "@/lib/inngest/functions";

export class ApiError extends Error {}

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
  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new ApiError(json.error ?? `Request failed (${res.status})`);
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

export async function startVideo(args: { projectId: string; character: Character; captionStyle: CaptionStyle; scenes: Scene[] }) {
  const { runId } = await post<{ runId: string }>("/api/videos", {
    projectId: args.projectId,
    character: args.character,
    captionStyle: args.captionStyle,
    scenes: args.scenes.map((s) => ({
      sceneId: s.id,
      dialogue: s.dialogue,
      visual: s.visual,
      onScreenText: s.onScreenText ?? "",
      emphasis: s.emphasis ?? [],
      // The storyboard row only applies while the visual cue is the one it was made for.
      storyboard: s.storyboard && s.visual === s.storyboardVisual ? s.storyboard : null,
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
