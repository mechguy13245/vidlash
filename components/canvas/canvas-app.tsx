"use client";
import "@xyflow/react/style.css";
import "./canvas.css";
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
  type OnNodeDrag,
  type OnNodesChange,
} from "@xyflow/react";
import { useEffect, useMemo, useState } from "react";
import { RENDER_COST } from "@/lib/canvas/presets";
import { assetsPlan, useStudio, videoInputHash } from "@/lib/canvas/store";
import { takePendingTopic } from "@/lib/pending-topic";
import AppSidebar from "./app-sidebar";
import AssetsNode from "./assets-node";
import CharacterNode from "./character-node";
import ExportNode from "./export-node";
import { Credits } from "./parts";
import ScriptNode from "./script-node";
import StartScreen from "./start-screen";
import TopicNode from "./topic-node";

const nodeTypes = {
  topic: TopicNode,
  script: ScriptNode,
  character: CharacterNode,
  assets: AssetsNode,
  export: ExportNode,
};

/** Topic → Script (+ Character) → Assets → Final video. */
const POSITIONS: Record<string, { x: number; y: number }> = {
  topic: { x: 0, y: 0 },
  character: { x: 0, y: 620 },
  script: { x: 420, y: 0 },
  assets: { x: 940, y: 0 },
  final: { x: 1460, y: 0 },
};

function buildNodes(prev: Node[]): Node[] {
  const saved = useStudio.getState().positions;
  const old = new Map(prev.map((n) => [n.id, n]));
  const make = (id: string, type: string): Node => ({
    id,
    type,
    data: {},
    position: old.get(id)?.position ?? saved[id] ?? POSITIONS[id],
    selected: old.get(id)?.selected,
    dragHandle: ".vc-node-head",
  });
  return [
    make("topic", "topic"),
    make("character", "character"),
    make("script", "script"),
    make("assets", "assets"),
    // "final" (not "export"): positions saved before the Assets step would overlap it.
    make("final", "export"),
  ];
}

function buildEdges(
  writing: boolean,
  assetsBusy: boolean,
  making: boolean,
): Edge[] {
  return [
    {
      id: "topic-script",
      source: "topic",
      target: "script",
      animated: writing,
    },
    {
      id: "script-assets",
      source: "script",
      target: "assets",
      animated: assetsBusy,
    },
    {
      id: "character-script",
      source: "character",
      target: "script",
      animated: writing,
      className: "vc-edge-soft",
    },
    { id: "assets-final", source: "assets", target: "final", animated: making },
  ];
}

export default function CanvasApp() {
  // A topic typed on the landing page (carried through sign-up) fills the brief.
  useEffect(() => {
    const topic = takePendingTopic();
    if (topic) useStudio.getState().updateBrief({ topic });
  }, []);
  // A video that was rendering when the page was reloaded keeps going.
  useEffect(() => {
    void useStudio.getState().refreshCredits();
    void useStudio.getState().resumeAssets();
    void useStudio.getState().resumeVideo();
  }, []);
  const writing = useStudio((s) => s.scriptStatus === "writing");
  const assetsBusy = useStudio((s) => s.assets.status === "making");
  const making = useStudio((s) => s.video.status === "making");
  const [nodes, setNodes] = useState<Node[]>(() => buildNodes([]));
  const edges = useMemo(
    () => buildEdges(writing, assetsBusy, making),
    [writing, assetsBusy, making],
  );
  const setPosition = useStudio((s) => s.setPosition);
  const started = useStudio((s) => s.started);

  const onNodesChange: OnNodesChange = (changes) =>
    setNodes((n) => changes.applyTo(n));
  const onNodeDragStop: OnNodeDrag = (_, __, dragged) =>
    dragged.forEach((n) => setPosition(n.id, n.position));

  return (
    <div className="vc-app">
      <AppSidebar />
      <div className="vc-main">
        {!started ? (
          <StartScreen />
        ) : (
          <>
            <TopBar />
            <div className="vc-canvas">
              <ReactFlow
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                onNodesChange={onNodesChange}
                onNodeDragStop={onNodeDragStop}
                nodesConnectable={false}
                deleteKeyCode={null}
                fitView
                fitViewOptions={{ padding: 0.15, maxZoom: 0.9 }}
                minZoom={0.2}
                maxZoom={1.5}
                proOptions={{ hideAttribution: true }}
              >
                <Background
                  variant={BackgroundVariant.Dots}
                  gap={22}
                  size={1.4}
                  color="#d8bfb6"
                />
                <Controls showInteractive={false} />
                <MiniMap
                  pannable
                  zoomable
                  nodeColor="#ead0c9"
                  maskColor="rgba(250,247,242,.7)"
                />
              </ReactFlow>
            </div>
          </>
        )}
      </div>
      <Toast />
    </div>
  );
}

/** The top bar always offers the next step: assets first, then the video. */
function TopBar() {
  const title = useStudio((s) => s.title);
  const setTitle = useStudio((s) => s.setTitle);
  const script = useStudio((s) => s.script);
  const character = useStudio((s) => s.character);
  const captionStyle = useStudio((s) => s.exportSettings.captionStyle);
  const assets = useStudio((s) => s.assets);
  const video = useStudio((s) => s.video);
  const generateAssets = useStudio((s) => s.generateAssets);
  const makeVideo = useStudio((s) => s.makeVideo);

  const scenes = script?.scenes ?? [];
  const plan = assetsPlan(script, assets, character);
  const blocked = character.kind === "custom" && !character.consent;
  const empty = scenes.some((sc) => !sc.dialogue.trim());
  const busy = assets.status === "making" || video.status === "making";
  const upToDate =
    video.status === "ready" &&
    video.madeFor === videoInputHash(script, character, captionStyle);
  const assetsStep = !plan.ready;
  const label =
    assets.status === "making"
      ? "Making assets…"
      : video.status === "making"
        ? "Making your video…"
        : assetsStep
          ? assets.scenes.length
            ? "Update assets"
            : "Generate assets"
          : upToDate
            ? "Video ready"
            : "Make my video";
  const cost = assetsStep ? plan.cost : RENDER_COST;

  return (
    <header className="vc-topbar">
      <input
        className="vc-title"
        aria-label="Project title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <ProviderBadge />
      <div className="vc-topbar-actions">
        <button
          type="button"
          className="vc-primary vc-primary-small"
          disabled={
            !scenes.length ||
            busy ||
            (!assetsStep && upToDate) ||
            blocked ||
            empty
          }
          title={
            blocked
              ? "Confirm image rights in the Character node first"
              : empty
                ? "Every scene needs dialogue"
                : !scenes.length
                  ? "Write a script first"
                  : undefined
          }
          onClick={() => void (assetsStep ? generateAssets() : makeVideo())}
        >
          {label}
          {scenes.length > 0 && !busy && !(!assetsStep && upToDate) && (
            <Credits n={cost} />
          )}
        </button>
      </div>
    </header>
  );
}

function Toast() {
  const toast = useStudio((s) => s.toast);
  const dismiss = useStudio((s) => s.dismissToast);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(dismiss, 4000);
    return () => clearTimeout(t);
  }, [toast, dismiss]);
  if (!toast) return null;
  return (
    <div className="vc-toast" role="status">
      {toast}
      <button type="button" aria-label="Dismiss" onClick={dismiss}>
        ×
      </button>
    </div>
  );
}

type Health = { llm: string; voice: string; visuals: string };

/** Shows which parts of generation are simulated (no provider key configured). */
function ProviderBadge() {
  const [health, setHealth] = useState<Health | null>(null);
  useEffect(() => {
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);
  if (!health) return null;
  const mocked = [
    health.llm === "mock" && "script",
    health.voice === "mock" && "voice",
    health.visuals === "mock" && "visuals",
  ].filter(Boolean);
  if (!mocked.length) return null;
  return (
    <span
      className="vc-demo"
      title={`No provider key configured for: ${mocked.join(", ")}`}
    >
      Demo mode ·{" "}
      {mocked.length === 3 ? "AI simulated" : `${mocked.join(" + ")} simulated`}
    </span>
  );
}
