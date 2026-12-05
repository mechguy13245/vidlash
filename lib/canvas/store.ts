"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import * as engine from "./mock-engine";
import {
  COST,
  MAX_SCENES,
  MIN_SCENES,
  PRESETS,
  STARTING_CREDITS,
  isTalkingScene,
  sceneCost,
  scenesNeedingWork,
} from "./presets";
import type {
  Brief,
  Character,
  ExportSettings,
  Project,
  Scene,
  Voice,
} from "./types";

type XY = { x: number; y: number };

type State = Project & {
  credits: number;
  positions: Record<string, XY>;
  toast: string;
  setTitle: (title: string) => void;
  updateBrief: (patch: Partial<Brief>) => void;
  writeScript: () => Promise<void>;
  updateScene: (id: string, patch: Partial<Pick<Scene, "dialogue" | "visual">>) => void;
  addScene: (afterIndex: number) => void;
  removeScene: (id: string) => void;
  setCharacter: (character: Character) => void;
  setVoice: (patch: Partial<Voice>) => void;
  generateScene: (id: string) => Promise<void>;
  generateAll: () => Promise<void>;
  setExport: (patch: Partial<ExportSettings>) => void;
  setPosition: (id: string, xy: XY) => void;
  dismissToast: () => void;
  reset: () => void;
};

function initial(): Project & { credits: number; positions: Record<string, XY>; toast: string } {
  return {
    title: "Untitled explainer",
    brief: { topic: "", duration: 30, tone: "funny", language: "en" },
    scriptStatus: "idle",
    script: null,
    character: { kind: "preset", presetId: PRESETS[0].id },
    voice: { voiceId: PRESETS[0].voiceId, speed: 1, emotion: "deadpan" },
    exportSettings: {
      captionStyle: "pop",
      music: true,
      musicTrack: "lofi",
      volume: 25,
    },
    credits: STARTING_CREDITS,
    positions: {},
    toast: "",
  };
}

/** Everything that changes a scene's output. If this changes, the scene is stale. */
export function sceneInputHash(
  scene: Scene,
  character: Character,
  voice: Voice,
) {
  const who =
    character.kind === "preset" ? character.presetId : `custom:${character.name}:${character.image.length}`;
  return String(
    engine.hash(
      [scene.dialogue, scene.visual, who, voice.voiceId, voice.speed, voice.emotion].join("|"),
    ),
  );
}

export const useStudio = create<State>()(
  persist(
    (set, get) => {
      const patchScene = (id: string, patch: Partial<Scene>) =>
        set((s) =>
          s.script
            ? {
                script: {
                  ...s.script,
                  scenes: s.script.scenes.map((sc) =>
                    sc.id === id ? { ...sc, ...patch } : sc,
                  ),
                },
              }
            : {},
        );

      const run = async (id: string) => {
        const { script, character, voice } = get();
        const scenes = script?.scenes ?? [];
        const index = scenes.findIndex((s) => s.id === id);
        if (index < 0) return;
        const scene = scenes[index];
        const cost = sceneCost(index, scenes.length);
        if (character.kind === "custom" && !character.consent) {
          set({ toast: "Confirm image rights in the Character node first." });
          patchScene(id, { status: scene.generatedHash ? "ready" : "idle" });
          return;
        }
        if (get().credits < cost) {
          set({ toast: "Not enough credits for that scene." });
          patchScene(id, { status: scene.generatedHash ? "ready" : "idle" });
          return;
        }
        set((s) => ({ credits: s.credits - cost }));
        const inputHash = sceneInputHash(scene, character, voice);
        patchScene(id, { status: "generating", progress: 5, error: undefined });
        try {
          const result = await engine.generateScene(
            scene,
            {
              talking: isTalkingScene(index, scenes.length),
              speed: voice.speed,
              seed: `${scene.visual}${index}`,
            },
            (stage, progress) => patchScene(id, { stage, progress }),
          );
          if (!get().script?.scenes.some((s) => s.id === id)) return;
          patchScene(id, {
            ...result,
            status: "ready",
            stage: undefined,
            progress: 100,
            generatedHash: inputHash,
          });
        } catch {
          set((s) => ({ credits: s.credits + cost, toast: "A scene failed. Credits refunded." }));
          patchScene(id, { status: "failed", stage: undefined, error: "Generation failed" });
        }
      };

      return {
        ...initial(),
        setTitle: (title) => set({ title }),
        updateBrief: (patch) => set((s) => ({ brief: { ...s.brief, ...patch } })),
        writeScript: async () => {
          const s = get();
          if (s.scriptStatus === "writing") return;
          if (s.credits < COST.script) {
            set({ toast: "Not enough credits to write a script." });
            return;
          }
          set({ scriptStatus: "writing", credits: s.credits - COST.script });
          try {
            const script = await engine.generateScript(get().brief);
            const version = (get().script?.version ?? 0) + 1;
            set((cur) => ({
              script: { ...script, version },
              scriptStatus: "ready",
              title:
                cur.title === "Untitled explainer" || cur.title === cur.script?.title
                  ? script.title
                  : cur.title,
            }));
          } catch {
            set((cur) => ({
              scriptStatus: cur.script ? "ready" : "idle",
              credits: cur.credits + COST.script,
              toast: "Script writing failed. Credit refunded.",
            }));
          }
        },
        updateScene: (id, patch) => patchScene(id, patch),
        addScene: (afterIndex) =>
          set((s) => {
            if (!s.script || s.script.scenes.length >= MAX_SCENES) return {};
            const scenes = [...s.script.scenes];
            scenes.splice(afterIndex + 1, 0, {
              id: crypto.randomUUID(),
              dialogue: "",
              visual: "",
              status: "idle",
              progress: 0,
            });
            return { script: { ...s.script, scenes } };
          }),
        removeScene: (id) =>
          set((s) => {
            if (!s.script || s.script.scenes.length <= MIN_SCENES) return {};
            return {
              script: {
                ...s.script,
                scenes: s.script.scenes.filter((sc) => sc.id !== id),
              },
            };
          }),
        setCharacter: (character) => set({ character }),
        setVoice: (patch) => set((s) => ({ voice: { ...s.voice, ...patch } })),
        generateScene: (id) => run(id),
        generateAll: async () => {
          const { script, character, voice } = get();
          if (!script) return;
          const todo = scenesNeedingWork(script.scenes, (sc) =>
            sceneInputHash(sc, character, voice),
          ).map((sc) => sc.id);
          todo.forEach((id) => patchScene(id, { status: "queued", progress: 0 }));
          const queue = [...todo];
          const worker = async () => {
            while (queue.length) await run(queue.shift()!);
          };
          await Promise.all([worker(), worker(), worker()]);
        },
        setExport: (patch) =>
          set((s) => ({ exportSettings: { ...s.exportSettings, ...patch } })),
        setPosition: (id, xy) =>
          set((s) => ({ positions: { ...s.positions, [id]: xy } })),
        dismissToast: () => set({ toast: "" }),
        reset: () => set({ ...initial() }),
      };
    },
    {
      name: "vidlash-canvas-v1",
      partialize: (s) => ({
        title: s.title,
        brief: s.brief,
        scriptStatus: s.scriptStatus,
        script: s.script,
        character: s.character,
        voice: s.voice,
        exportSettings: s.exportSettings,
        credits: s.credits,
        positions: s.positions,
      }),
      // Work in flight cannot survive a reload: settle it back to a resting state.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        const script = p.script
          ? {
              ...p.script,
              scenes: p.script.scenes.map((sc) =>
                sc.status === "generating" || sc.status === "queued"
                  ? { ...sc, status: sc.generatedHash ? ("ready" as const) : ("idle" as const), stage: undefined, progress: sc.generatedHash ? 100 : 0 }
                  : sc,
              ),
            }
          : null;
        return {
          ...current,
          ...p,
          script,
          scriptStatus:
            p.scriptStatus === "writing" ? (script ? "ready" : "idle") : (p.scriptStatus ?? current.scriptStatus),
        };
      },
    },
  ),
);
