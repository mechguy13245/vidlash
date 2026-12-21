"use client";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { privateDraftSession } from "@/lib/private-draft-session";
import { hash } from "./hash";
import * as api from "./api-engine";
import { MAX_SCENES, MIN_SCENES, PRESETS } from "./presets";
import { characterKey, imageKey, voiceFor, voiceKey, type SceneAsset } from "./assets";
import type { AssetsState, Brief, CaptionStyle, Character, ExportSettings, FinalVideo, Project, Scene, Script } from "./types";

type XY = { x: number; y: number };

type State = Project & {
  /** Server-side project id for the generation API. */
  projectId: string;
  /** False on the start screen; true once the brief is submitted and the canvas opens. */
  started: boolean;
  /** What the script pipeline is doing right now ("researching", "judging hooks", …). */
  scriptStage: string;
  scriptError?: string;
  pendingScriptId?: string;
  resumeScript: () => Promise<void>;
  assets: AssetsState;
  video: FinalVideo;
  positions: Record<string, XY>;
  toast: string;
  setTitle: (title: string) => void;
  updateBrief: (patch: Partial<Brief>) => void;
  /** Start or regenerate the script, the only Studio step before export that spends credits. */
  start: () => Promise<"insufficient_credits" | void>;
  updateScene: (id: string, patch: Partial<Pick<Scene, "dialogue" | "visual">>) => void;
  addScene: (afterIndex: number) => void;
  removeScene: (id: string) => void;
  rewriteScene: (id: string, instruction?: string) => Promise<void>;
  setCharacter: (character: Character) => void;
  /** Approves the script and character and makes every new or changed scene's voice and image. */
  generateAssets: () => Promise<void>;
  /** Re-makes one scene's image, keeping everything else. */
  redoImage: (sceneId: string) => Promise<void>;
  /** Picks up assets that were still being made when the page was reloaded. */
  resumeAssets: () => Promise<void>;
  /** Renders the ready assets into the final video. */
  makeVideo: () => Promise<void>;
  /** Picks up a video that was still rendering when the page was reloaded. */
  resumeVideo: () => Promise<void>;
  setExport: (patch: Partial<ExportSettings>) => void;
  setPosition: (id: string, xy: XY) => void;
  dismissToast: () => void;
  reset: () => void;
};

const IDLE_VIDEO: FinalVideo = { status: "idle", stage: "", progress: 0 };
const IDLE_ASSETS: AssetsState = { status: "idle", stage: "", progress: 0, scenes: [], making: [] };

export type SceneAssetStatus = "missing" | "changed" | "ready";

/** Whether a scene's assets match its current text. */
export function sceneAssetStatus(scene: Scene, asset: SceneAsset | undefined, character: Character) {
  const sb = api.sentStoryboard(scene);
  if (!asset) return { status: "missing" as SceneAssetStatus, voice: true, image: true };
  const voice = asset.voiceKey !== voiceKey(scene.dialogue, voiceFor(character), sb?.voice_tag);
  const image = asset.imageKey !== imageKey(scene.visual, sb, character);
  return { status: (voice || image ? "changed" : "ready") as SceneAssetStatus, voice, image };
}

/** The Assets step at a glance: which scenes need making. */
export function assetsPlan(script: Script | null, assets: AssetsState, character: Character) {
  const byId = new Map(assets.scenes.map((a) => [a.sceneId, a]));
  const rows = (script?.scenes ?? []).map((scene) => ({ scene, asset: byId.get(scene.id), ...sceneAssetStatus(scene, byId.get(scene.id), character) }));
  const voices = rows.filter((r) => r.voice).length;
  const images = rows.filter((r) => r.image).length;
  const orderMatches = assets.scriptRunId === script?.runId && assets.scenes.length === rows.length && rows.every((r, i) => assets.scenes[i]?.sceneId === r.scene.id);
  return {
    rows,
    voices,
    images,
    /** Every scene has up-to-date assets in script order: the video can be rendered. */
    ready: rows.length > 0 && voices === 0 && images === 0 && orderMatches && Boolean(assets.doneRunId),
  };
}

function initial() {
  return {
    projectId: crypto.randomUUID(),
    started: false,
    scriptError: undefined,
    scriptStage: "",
    pendingScriptId: undefined,
    assets: IDLE_ASSETS,
    video: IDLE_VIDEO,
    title: "Untitled video",
    brief: { topic: "", duration: 30, tone: "funny", language: "en" } as Brief,
    scriptStatus: "idle" as const,
    script: null,
    character: { kind: "preset", presetId: PRESETS[0].id } as Character,
    voice: voiceFor({ kind: "preset", presetId: PRESETS[0].id }),
    exportSettings: { captionStyle: "pop", music: false, musicTrack: "lofi", volume: 25 } as ExportSettings,
    positions: {},
    toast: "",
  };
}

/** Final video depends on the selected assets, timing, captions and character. */
export function videoInputHash(script: Script | null, character: Character, captionStyle: CaptionStyle, assetsRunId?: string) {
  if (!script) return "";
  const scenes = script.scenes.map((s) => {
    const sb = api.sentStoryboard(s);
    return [
      s.id, voiceKey(s.dialogue, voiceFor(character), sb?.voice_tag), imageKey(s.visual, sb, character),
      sb?.pause_after_ms, s.onScreenText, s.emphasis,
    ];
  });
  return String(hash(JSON.stringify([script.runId, assetsRunId, characterKey(character), captionStyle, scenes])));
}

/** A persisted preview is only current for the script revision, assets and settings that made it. */
export function currentPreviewId(video: FinalVideo, script: Script | null, character: Character, style: CaptionStyle, assets: AssetsState) {
  if (video.status !== "ready" || !api.isVideoPreview(video.runId, video.url) ||
      !script?.runId || assets.scriptRunId !== script.runId || !assets.doneRunId) return;
  if (video.madeFor === videoInputHash(script, character, style, assets.doneRunId)) return video.runId;
}

export const useStudio = create<State>()(
  persist(
    (set, get) => {
      const patchScene = (id: string, patch: Partial<Scene>) =>
        set((s) =>
          s.script ? { script: { ...s.script, scenes: s.script.scenes.map((sc) => (sc.id === id ? { ...sc, ...patch } : sc)) } } : {},
        );

      const scriptFailed = (error: unknown) => {
        const message = error instanceof api.ApiError ? error.message : "Couldn’t write the script. Try again.";
        set((cur) => ({
          started: !!cur.script,
          scriptStatus: cur.script ? "ready" : "idle",
          pendingScriptId: undefined,
          scriptStage: "",
          scriptError: message,
        }));
      };

      const followScript = async (runId: string) => {
        try {
          const script = await api.waitForScript(runId, (scriptStage) => {
            if (get().pendingScriptId === runId) set({ scriptStage });
          });
          if (get().pendingScriptId !== runId) return;
          set((cur) => ({
            script: { ...script, version: (cur.script?.version ?? 0) + 1 },
            scriptStatus: "ready",
            pendingScriptId: undefined,
            scriptStage: "",
            // Older projects were saved with the previous placeholder title.
            title: cur.title === "Untitled video" || cur.title === "Untitled explainer" || cur.title === cur.script?.title ? script.title : cur.title,
          }));
        } catch (error) {
          if (get().pendingScriptId === runId) scriptFailed(error);
        }
      };

      const follow = async (runId: string, madeFor: string) => {
        try {
          const out = await api.waitForVideo(runId, (stage, progress) =>
            set((s) => (s.video.runId === runId ? { video: { ...s.video, stage, progress } } : {})),
          );
          if (get().video.runId !== runId) return;
          set({ video: { status: "ready", stage: "", progress: 100, runId, madeFor, url: out.videoUrl, poster: out.posterUrl ?? undefined, seconds: out.seconds } });
        } catch (error) {
          if (get().video.runId !== runId) return;
          const message = error instanceof api.ApiError ? error.message : "The video failed.";
          set({ video: { ...IDLE_VIDEO, status: "failed", error: message } });
        }
      };

      const followAssets = async (runId: string) => {
        try {
          const scenes = await api.waitForAssets(runId, (stage, progress) =>
            set((s) => (s.assets.runId === runId ? { assets: { ...s.assets, stage, progress } } : {})),
          );
          if (get().assets.runId !== runId) return;
          set({ assets: { status: "ready", stage: "", progress: 100, doneRunId: runId, scriptRunId: get().script?.runId, scenes, making: [] } });
        } catch (error) {
          if (get().assets.runId !== runId) return;
          const message = error instanceof api.ApiError ? error.message : "Making the assets failed.";
          // Earlier assets stay usable.
          set((s) => ({
            assets: { ...s.assets, status: s.assets.doneRunId ? "ready" : "failed", stage: "", progress: 0, runId: undefined, making: [], error: message },
          }));
        }
      };

      const startAssets = async (opts: { redo?: string }) => {
        const { script, character, projectId, assets } = get();
        if (!script || assets.status === "making" || get().scriptStatus === "writing") return;
        if (character.kind === "custom" && !character.consent) {
          set({ toast: "Confirm image rights in Character first." });
          return;
        }
        if (script.scenes.some((s) => !s.dialogue.trim())) {
          set({ toast: "Every scene needs dialogue." });
          return;
        }
        const plan = assetsPlan(script, assets, character);
        const making = opts.redo ? plan.rows.filter((r) => r.scene.id === opts.redo || r.status === "missing").map((r) => r.scene.id) : plan.rows.filter((r) => r.status !== "ready").map((r) => r.scene.id);
        set((s) => ({ assets: { ...s.assets, status: "making", stage: "starting", progress: 2, making, error: undefined } }));
        try {
          const res = await api.startAssets({
            projectId,
            character,
            scenes: script.scenes,
            scriptRunId: script.runId,
            expectedCost: 0,
            fromRunId: assets.doneRunId ?? null,
            redoImages: opts.redo ? [opts.redo] : [],
            mode: opts.redo ? "only-redo" : "changed",
          });
          if (get().projectId !== projectId) return;
          if (res.unchanged) {
            set((s) => ({ assets: { ...s.assets, status: "ready", scriptRunId: script.runId, doneRunId: res.runId, scenes: res.scenes, stage: "", progress: 100, making: [] } }));
            return;
          }
          set((s) => ({ assets: { ...s.assets, runId: res.runId } }));
          await followAssets(res.runId);
        } catch (error) {
          if (get().projectId !== projectId) return;
          const message = error instanceof api.ApiError ? error.message : "The assets failed to start.";
          set((s) => ({
            assets: { ...s.assets, status: s.assets.doneRunId ? "ready" : "failed", stage: "", progress: 0, making: [], error: message },
          }));
        }
      };

      return {
        ...initial(),
        setTitle: (title) => set({ title }),
        updateBrief: (patch) => set((s) => ({ brief: { ...s.brief, ...patch }, scriptError: undefined })),
        start: async () => {
          const { scriptStatus, assets, video, projectId, brief, character, voice } = get();
          if (scriptStatus === "writing" || assets.status === "making" || video.status === "making" || !brief.topic.trim()) return;
          if (character.kind === "custom" && !character.consent) {
            set({ toast: "Confirm image rights for your character first." });
            return;
          }
          set({ started: true, scriptStatus: "writing", scriptError: undefined, scriptStage: "queued" });
          try {
            const pendingScriptId = await api.startScript({ projectId, brief, character, voice });
            if (get().projectId !== projectId) return;
            set({ pendingScriptId });
            await followScript(pendingScriptId);
          } catch (error) {
            if (get().projectId !== projectId) return;
            scriptFailed(error);
            if (error instanceof api.ApiError && error.code === "insufficient_credits") return "insufficient_credits";
          }
        },
        resumeScript: async () => {
          const { scriptStatus, pendingScriptId } = get();
          if (scriptStatus === "writing" && pendingScriptId) await followScript(pendingScriptId);
        },
        updateScene: (id, patch) => patchScene(id, patch),
        addScene: (afterIndex) =>
          set((s) => {
            if (!s.script || s.script.scenes.length >= MAX_SCENES) return {};
            const scenes = [...s.script.scenes];
            scenes.splice(afterIndex + 1, 0, { id: crypto.randomUUID(), dialogue: "", visual: "", status: "idle", progress: 0 });
            return { script: { ...s.script, scenes } };
          }),
        removeScene: (id) =>
          set((s) => {
            if (!s.script || s.script.scenes.length <= MIN_SCENES) return {};
            return { script: { ...s.script, scenes: s.script.scenes.filter((sc) => sc.id !== id) } };
          }),
        rewriteScene: async (id, instruction = "") => {
          const { script, projectId } = get();
          if (!script) return;
          try {
            const { scene } = await api.rewriteScene({ projectId, sceneId: id, instruction, scenes: script.scenes });
            if (get().projectId !== projectId || get().script !== script) return;
            patchScene(id, { dialogue: scene.dialogue, onScreenText: scene.on_screen_text, emphasis: scene.caption_emphasis });
          } catch (error) {
            set({ toast: error instanceof api.ApiError ? error.message : "Rewrite failed." });
          }
        },
        setCharacter: (character) => set({ character, voice: voiceFor(character) }),
        generateAssets: () => startAssets({}),
        redoImage: (sceneId) => startAssets({ redo: sceneId }),
        resumeAssets: async () => {
          const { assets } = get();
          if (assets.status === "making" && assets.runId) await followAssets(assets.runId);
          else if (assets.status === "making") set({ assets: { ...assets, status: assets.doneRunId ? "ready" : "idle", making: [] } });
        },
        makeVideo: async () => {
          const { script, character, exportSettings, projectId, video, assets } = get();
          if (!script || video.status === "making" || assets.status === "making" || get().scriptStatus === "writing") return;
          const plan = assetsPlan(script, assets, character);
          if (!plan.ready || !assets.doneRunId) {
            set({ toast: "Generate assets first." });
            return;
          }
          const madeFor = videoInputHash(script, character, exportSettings.captionStyle, assets.doneRunId);
          set({ video: { status: "making", stage: "starting", progress: 2, madeFor } });
          try {
            const runId = await api.startVideo({ projectId, character, scriptRunId: script.runId, assetsRunId: assets.doneRunId, captionStyle: exportSettings.captionStyle, scenes: script.scenes });
            if (get().projectId !== projectId) return;
            set((s) => ({ video: { ...s.video, runId } }));
            await follow(runId, madeFor);
          } catch (error) {
            if (get().projectId !== projectId) return;
            const message = error instanceof api.ApiError ? error.message : "The video failed to start.";
            set({ video: { ...IDLE_VIDEO, status: "failed", error: message } });
          }
        },
        resumeVideo: async () => {
          const { video } = get();
          if (video.status === "making" && video.runId) await follow(video.runId, video.madeFor ?? "");
          else if (video.status === "making") set({ video: IDLE_VIDEO });
        },
        setExport: (patch) => set((s) => ({ exportSettings: { ...s.exportSettings, ...patch } })),
        setPosition: (id, xy) => set((s) => ({ positions: { ...s.positions, [id]: xy } })),
        dismissToast: () => set({ toast: "" }),
        reset: () => set(initial()),
      };
    },
    {
      name: "vidlash-canvas-v1",
      storage: createJSONStorage(() => privateDraftSession()!.storage),
      partialize: (s) => ({
        projectId: s.projectId,
        started: s.started,
        title: s.title,
        brief: s.brief,
        scriptStatus: s.scriptStatus,
        pendingScriptId: s.pendingScriptId,
        script: s.script,
        character: s.character,
        voice: s.voice,
        assets: s.assets,
        video: s.video,
        exportSettings: s.exportSettings,
        positions: s.positions,
      }),
      // Older drafts may lack an accepted run ID. Never submit a new job on load.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        return {
          ...current,
          ...p,
          voice: voiceFor(p.character ?? current.character),
          // Projects from before the start screen open straight on the canvas.
          started: p.started ?? Boolean(p.script),
          assets: { ...IDLE_ASSETS, ...(p.assets ?? {}) },
          // Old drafts may contain a direct CDN link. Keep their editable assets and rebuild the preview on demand.
          video: p.video?.status === "ready" && !api.isVideoPreview(p.video.runId, p.video.url)
            ? IDLE_VIDEO
            : p.video ?? IDLE_VIDEO,
          scriptStatus: p.scriptStatus === "writing" && !p.pendingScriptId ? (p.script ? "ready" : "idle") : (p.scriptStatus ?? current.scriptStatus),
        };
      },
    },
  ),
);
