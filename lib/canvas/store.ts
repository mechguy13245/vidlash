"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { hash } from "./hash";
import * as api from "./api-engine";
import { COST, MAX_SCENES, MIN_SCENES, PRESETS, videoCost } from "./presets";
import type { Brief, CaptionStyle, Character, ExportSettings, FinalVideo, Project, Scene, Script, Voice } from "./types";

type XY = { x: number; y: number };

type State = Project & {
  /** Server-side project id for the generation API. */
  projectId: string;
  /** What the script pipeline is doing right now ("researching", "judging hooks", …). */
  scriptStage: string;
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
  updateScene: (id: string, patch: Partial<Pick<Scene, "dialogue" | "visual">>) => void;
  addScene: (afterIndex: number) => void;
  removeScene: (id: string) => void;
  rewriteScene: (id: string, instruction?: string) => Promise<void>;
  setCharacter: (character: Character) => void;
  /** Approves the script and character and makes the final video. */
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

function initial() {
  return {
    projectId: crypto.randomUUID(),
    scriptStage: "",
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
        makeVideo: async () => {
          const { script, character, exportSettings, projectId, credits, creditsKnown, video } = get();
          if (!script || video.status === "making") return;
          if (character.kind === "custom" && !character.consent) {
            set({ toast: "Confirm image rights in the Character node first." });
            return;
          }
          if (script.scenes.some((s) => !s.dialogue.trim())) {
            set({ toast: "Every scene needs dialogue." });
            return;
          }
          const cost = videoCost(script.scenes.length);
          if (creditsKnown && credits < cost) {
            set({ toast: `This video needs ${cost} credits.`, creditsOpen: true });
            return;
          }
          const madeFor = videoInputHash(script, character, exportSettings.captionStyle);
          set({ credits: Math.max(0, credits - cost), video: { status: "making", stage: "starting", progress: 2, madeFor, cost } });
          try {
            const runId = await api.startVideo({ projectId, character, captionStyle: exportSettings.captionStyle, scenes: script.scenes });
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
        title: s.title,
        brief: s.brief,
        scriptStatus: s.scriptStatus,
        script: s.script,
        character: s.character,
        voice: s.voice,
        video: s.video,
        exportSettings: s.exportSettings,
        positions: s.positions,
      }),
      // A script mid-write cannot survive a reload; a video mid-render is resumed by resumeVideo().
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        return {
          ...current,
          ...p,
          voice: voiceFor(p.character ?? current.character),
          video: p.video ?? IDLE_VIDEO,
          scriptStatus: p.scriptStatus === "writing" ? (p.script ? "ready" : "idle") : (p.scriptStatus ?? current.scriptStatus),
        };
      },
    },
  ),
);
