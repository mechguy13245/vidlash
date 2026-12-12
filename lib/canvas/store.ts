"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { hash } from "./hash";
import * as api from "./api-engine";
import { COST, MAX_SCENES, MIN_SCENES, PRESETS, RENDER_COST, assetsCost } from "./presets";
import { imageKey, voiceKey, type SceneAsset } from "./assets";
import type { AssetsState, Brief, CaptionStyle, Character, ExportSettings, FinalVideo, Project, Scene, Script, Voice } from "./types";

type XY = { x: number; y: number };

type State = Project & {
  /** Server-side project id for the generation API. */
  projectId: string;
  /** False on the start screen; true once the brief is submitted and the canvas opens. */
  started: boolean;
  /** What the script pipeline is doing right now ("researching", "judging hooks", …). */
  scriptStage: string;
  assets: AssetsState;
  video: FinalVideo;
  /** Display copy of the server balance (GET /api/credits). */
  credits: number;
  /** False until the first balance arrives, or when signed out. */
  creditsKnown: boolean;
  creditsOpen: boolean;
  positions: Record<string, XY>;
  toast: string;
  setTitle: (title: string) => void;
  updateBrief: (patch: Partial<Brief>) => void;
  writeScript: () => Promise<void>;
  /** Start screen submit: opens the canvas and starts writing the script. */
  start: () => void;
  updateScene: (id: string, patch: Partial<Pick<Scene, "dialogue" | "visual">>) => void;
  addScene: (afterIndex: number) => void;
  removeScene: (id: string) => void;
  rewriteScene: (id: string, instruction?: string) => Promise<void>;
  setCharacter: (character: Character) => void;
  /** Approves the script and character and makes every new or changed scene's voice and image. */
  generateAssets: () => Promise<void>;
  /** Re-makes one scene's image (1 credit), keeping everything else. */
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
  refreshCredits: () => Promise<void>;
  openCredits: () => void;
  closeCredits: () => void;
  reset: () => void;
};

const IDLE_VIDEO: FinalVideo = { status: "idle", stage: "", progress: 0 };
const IDLE_ASSETS: AssetsState = { status: "idle", stage: "", progress: 0, scenes: [], making: [] };

export type SceneAssetStatus = "missing" | "changed" | "ready";

/** Whether a scene's assets match its current text, and what re-making them costs. */
export function sceneAssetStatus(scene: Scene, asset: SceneAsset | undefined, character: Character) {
  const sb = scene.storyboard && scene.visual === scene.storyboardVisual ? scene.storyboard : null;
  if (!asset) return { status: "missing" as SceneAssetStatus, voice: true, image: true };
  const voice = asset.voiceKey !== voiceKey(scene.dialogue, voiceFor(character).voiceId);
  const image = asset.imageKey !== imageKey(scene.visual, sb, character);
  return { status: (voice || image ? "changed" : "ready") as SceneAssetStatus, voice, image };
}

/** The Assets step at a glance: which scenes need making and what it costs. */
export function assetsPlan(script: Script | null, assets: AssetsState, character: Character) {
  const byId = new Map(assets.scenes.map((a) => [a.sceneId, a]));
  const rows = (script?.scenes ?? []).map((scene) => ({ scene, asset: byId.get(scene.id), ...sceneAssetStatus(scene, byId.get(scene.id), character) }));
  const voices = rows.filter((r) => r.voice).length;
  const images = rows.filter((r) => r.image).length;
  const orderMatches = assets.scenes.length === rows.length && rows.every((r, i) => assets.scenes[i]?.sceneId === r.scene.id);
  return {
    rows,
    voices,
    images,
    cost: assetsCost(voices, images),
    /** Every scene has up-to-date assets in script order: the video can be rendered. */
    ready: rows.length > 0 && voices === 0 && images === 0 && orderMatches && Boolean(assets.doneRunId),
  };
}

function initial() {
  return {
    projectId: crypto.randomUUID(),
    started: false,
    scriptStage: "",
    assets: IDLE_ASSETS,
    video: IDLE_VIDEO,
    title: "Untitled explainer",
    brief: { topic: "", duration: 30, tone: "funny", language: "en" } as Brief,
    scriptStatus: "idle" as const,
    script: null,
    character: { kind: "preset", presetId: PRESETS[0].id } as Character,
    voice: voiceFor({ kind: "preset", presetId: PRESETS[0].id }),
    exportSettings: { captionStyle: "pop", music: false, musicTrack: "lofi", volume: 25 } as ExportSettings,
    credits: 0,
    creditsKnown: false,
    creditsOpen: false,
    positions: {},
    toast: "",
  };
}

/** Each character has a fixed voice (no voice controls in the product). */
export function voiceFor(character: Character): Voice {
  const preset = character.kind === "preset" ? PRESETS.find((p) => p.id === character.presetId) : undefined;
  return { voiceId: preset?.voiceId ?? "narrator", speed: 1, emotion: "upbeat" };
}

/** Everything the final video depends on. If this changes, the video is out of date. */
export function videoInputHash(script: Script | null, character: Character, captionStyle: CaptionStyle) {
  if (!script) return "";
  const who = character.kind === "preset" ? character.presetId : `custom:${character.name}:${character.image.length}`;
  return String(hash([...script.scenes.map((s) => `${s.dialogue}§${s.visual}`), who, captionStyle].join("|")));
}

export const useStudio = create<State>()(
  persist(
    (set, get) => {
      const patchScene = (id: string, patch: Partial<Scene>) =>
        set((s) =>
          s.script ? { script: { ...s.script, scenes: s.script.scenes.map((sc) => (sc.id === id ? { ...sc, ...patch } : sc)) } } : {},
        );

      const follow = async (runId: string, madeFor: string) => {
        try {
          const out = await api.waitForVideo(runId, (stage, progress) =>
            set((s) => (s.video.runId === runId ? { video: { ...s.video, stage, progress } } : {})),
          );
          if (get().video.runId !== runId) return;
          set({ video: { status: "ready", stage: "", progress: 100, runId, madeFor, url: out.videoUrl, poster: out.posterUrl ?? undefined, seconds: out.seconds } });
          void get().refreshCredits();
        } catch (error) {
          if (get().video.runId !== runId) return;
          const message = error instanceof api.ApiError ? error.message : "The video failed.";
          set({ video: { ...IDLE_VIDEO, status: "failed", error: message }, toast: `${message} Credits refunded.` });
          void get().refreshCredits();
        }
      };

      const followAssets = async (runId: string) => {
        try {
          const scenes = await api.waitForAssets(runId, (stage, progress) =>
            set((s) => (s.assets.runId === runId ? { assets: { ...s.assets, stage, progress } } : {})),
          );
          if (get().assets.runId !== runId) return;
          set({ assets: { status: "ready", stage: "", progress: 100, doneRunId: runId, scenes, making: [] } });
          void get().refreshCredits();
        } catch (error) {
          if (get().assets.runId !== runId) return;
          const message = error instanceof api.ApiError ? error.message : "Making the assets failed.";
          // Earlier assets stay usable.
          set((s) => ({
            assets: { ...s.assets, status: s.assets.doneRunId ? "ready" : "failed", stage: "", progress: 0, runId: undefined, making: [], error: message },
            toast: `${message} Credits refunded.`,
          }));
          void get().refreshCredits();
        }
      };

      const startAssets = async (opts: { redo?: string }) => {
        const { script, character, projectId, credits, creditsKnown, assets } = get();
        if (!script || assets.status === "making") return;
        if (character.kind === "custom" && !character.consent) {
          set({ toast: "Confirm image rights in the Character node first." });
          return;
        }
        if (script.scenes.some((s) => !s.dialogue.trim())) {
          set({ toast: "Every scene needs dialogue." });
          return;
        }
        const plan = assetsPlan(script, assets, character);
        // A single-image redo also re-voices that scene if its line changed.
        const redoRow = opts.redo ? plan.rows.find((r) => r.scene.id === opts.redo) : undefined;
        const making = opts.redo ? plan.rows.filter((r) => r.scene.id === opts.redo || r.status === "missing").map((r) => r.scene.id) : plan.rows.filter((r) => r.status !== "ready").map((r) => r.scene.id);
        const cost = opts.redo ? assetsCost(redoRow?.voice ? 1 : 0, 1) + plan.rows.filter((r) => r.status === "missing" && r.scene.id !== opts.redo).length * (COST.voice + COST.visuals) : plan.cost;
        if (creditsKnown && credits < cost) {
          set({ toast: `This needs ${cost} credits.`, creditsOpen: true });
          return;
        }
        set((s) => ({ credits: Math.max(0, credits - cost), assets: { ...s.assets, status: "making", stage: "starting", progress: 2, making, error: undefined } }));
        try {
          const res = await api.startAssets({
            projectId,
            character,
            scenes: script.scenes,
            fromRunId: assets.doneRunId ?? null,
            redoImages: opts.redo ? [opts.redo] : [],
            mode: opts.redo ? "only-redo" : "changed",
          });
          if (res.unchanged) {
            set((s) => ({ assets: { ...s.assets, status: "ready", stage: "", progress: 100, making: [] } }));
            void get().refreshCredits();
            return;
          }
          set((s) => ({ assets: { ...s.assets, runId: res.runId } }));
          void get().refreshCredits();
          await followAssets(res.runId);
        } catch (error) {
          const message = error instanceof api.ApiError ? error.message : "The assets failed to start.";
          const broke = error instanceof api.ApiError && error.code === "insufficient_credits";
          set((s) => ({
            assets: { ...s.assets, status: s.assets.doneRunId ? "ready" : "failed", stage: "", progress: 0, making: [], error: message },
            toast: broke ? message : `${message} Credits refunded.`,
            creditsOpen: broke || s.creditsOpen,
          }));
          void get().refreshCredits();
        }
      };

      return {
        ...initial(),
        setTitle: (title) => set({ title }),
        updateBrief: (patch) => set((s) => ({ brief: { ...s.brief, ...patch } })),
        writeScript: async () => {
          const s = get();
          if (s.scriptStatus === "writing") return;
          if (s.creditsKnown && s.credits < COST.script) {
            set({ toast: `Writing a script needs ${COST.script} credits.`, creditsOpen: true });
            return;
          }
          // Optimistic; the server charges and the balance is refreshed below.
          set({ scriptStatus: "writing", scriptStage: "queued", credits: Math.max(0, s.credits - COST.script) });
          try {
            const { projectId, brief, character, voice } = get();
            const script = await api.generateScript({ projectId, brief, character, voice }, (scriptStage) => set({ scriptStage }));
            const version = (get().script?.version ?? 0) + 1;
            set((cur) => ({
              script: { ...script, version },
              scriptStatus: "ready",
              scriptStage: "",
              title: cur.title === "Untitled explainer" || cur.title === cur.script?.title ? script.title : cur.title,
            }));
            void get().refreshCredits();
          } catch (error) {
            const message = error instanceof api.ApiError ? error.message : "Script writing failed.";
            const broke = error instanceof api.ApiError && error.code === "insufficient_credits";
            set((cur) => ({
              scriptStatus: cur.script ? "ready" : "idle",
              scriptStage: "",
              toast: broke ? message : `${message} Credits refunded.`,
              creditsOpen: broke || cur.creditsOpen,
            }));
            void get().refreshCredits();
          }
        },
        start: () => {
          const { brief, character, credits, creditsKnown } = get();
          if (!brief.topic.trim()) return;
          if (character.kind === "custom" && !character.consent) {
            set({ toast: "Confirm image rights for your character first." });
            return;
          }
          // Not enough credits: stay on the start screen with the top-up open.
          if (creditsKnown && credits < COST.script) {
            set({ toast: `Writing a script needs ${COST.script} credits.`, creditsOpen: true });
            return;
          }
          set({ started: true });
          void get().writeScript();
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
          const { script, character, exportSettings, projectId, credits, creditsKnown, video, assets } = get();
          if (!script || video.status === "making") return;
          const plan = assetsPlan(script, assets, character);
          if (!plan.ready || !assets.doneRunId) {
            set({ toast: "Generate the assets first: every scene needs its voice and image." });
            return;
          }
          const cost = RENDER_COST;
          if (creditsKnown && credits < cost) {
            set({ toast: `Rendering needs ${cost} credit.`, creditsOpen: true });
            return;
          }
          const madeFor = videoInputHash(script, character, exportSettings.captionStyle);
          set({ credits: Math.max(0, credits - cost), video: { status: "making", stage: "starting", progress: 2, madeFor, cost } });
          try {
            const runId = await api.startVideo({ projectId, assetsRunId: assets.doneRunId, captionStyle: exportSettings.captionStyle, scenes: script.scenes });
            set((s) => ({ video: { ...s.video, runId } }));
            void get().refreshCredits();
            await follow(runId, madeFor);
          } catch (error) {
            const message = error instanceof api.ApiError ? error.message : "The video failed to start.";
            const broke = error instanceof api.ApiError && error.code === "insufficient_credits";
            set((s) => ({
              video: { ...IDLE_VIDEO, status: "failed", error: message },
              toast: broke ? message : `${message} Credits refunded.`,
              creditsOpen: broke || s.creditsOpen,
            }));
            void get().refreshCredits();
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
        refreshCredits: async () => {
          try {
            const balance = await api.getCredits();
            set(balance === null ? { credits: 0, creditsKnown: false } : { credits: balance, creditsKnown: true });
          } catch {
            // Keep the last known balance.
          }
        },
        openCredits: () => set({ creditsOpen: true }),
        closeCredits: () => set({ creditsOpen: false }),
        // A new project keeps the account's balance.
        reset: () => set((s) => ({ ...initial(), credits: s.credits, creditsKnown: s.creditsKnown })),
      };
    },
    {
      name: "vidlash-canvas-v1",
      partialize: (s) => ({
        projectId: s.projectId,
        started: s.started,
        title: s.title,
        brief: s.brief,
        scriptStatus: s.scriptStatus,
        script: s.script,
        character: s.character,
        voice: s.voice,
        assets: s.assets,
        video: s.video,
        exportSettings: s.exportSettings,
        positions: s.positions,
      }),
      // A script mid-write cannot survive a reload; assets and a video in progress are resumed by resumeAssets() / resumeVideo().
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        return {
          ...current,
          ...p,
          voice: voiceFor(p.character ?? current.character),
          // Projects from before the start screen open straight on the canvas.
          started: p.started ?? Boolean(p.script),
          assets: { ...IDLE_ASSETS, ...(p.assets ?? {}) },
          video: p.video ?? IDLE_VIDEO,
          scriptStatus: p.scriptStatus === "writing" ? (p.script ? "ready" : "idle") : (p.scriptStatus ?? current.scriptStatus),
        };
      },
    },
  ),
);
