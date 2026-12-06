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
import { videoCost } from "@/lib/canvas/presets";
import { useStudio, videoInputHash } from "@/lib/canvas/store";
import { takePendingTopic } from "@/lib/pending-topic";
import AppSidebar from "./app-sidebar";
import CharacterNode from "./character-node";
import ExportNode from "./export-node";
import { Credits } from "./parts";
import ScriptNode from "./script-node";
import TopicNode from "./topic-node";

const nodeTypes = {
  topic: TopicNode,
  script: ScriptNode,
  character: CharacterNode,
  export: ExportNode,
};

/** Topic → Script → (Character) → Final video. */
const POSITIONS: Record<string, { x: number; y: number }> = {
  topic: { x: 0, y: 0 },
  character: { x: 0, y: 620 },
  script: { x: 420, y: 0 },
  export: { x: 940, y: 0 },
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
    make("export", "export"),
  ];
}

function buildEdges(writing: boolean, making: boolean): Edge[] {
  return [
    {
      id: "topic-script",
      source: "topic",
      target: "script",
      animated: writing,
    },
    {
      id: "script-export",
      source: "script",
      target: "export",
      animated: making,
    },
    {
      id: "character-export",
      source: "character",
      target: "export",
      animated: making,
      className: "vc-edge-soft",
    },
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
    void useStudio.getState().resumeVideo();
  }, []);
  const writing = useStudio((s) => s.scriptStatus === "writing");
  const making = useStudio((s) => s.video.status === "making");
  const [nodes, setNodes] = useState<Node[]>(() => buildNodes([]));
  const edges = useMemo(() => buildEdges(writing, making), [writing, making]);
  const setPosition = useStudio((s) => s.setPosition);

  const onNodesChange: OnNodesChange = (changes) =>
    setNodes((n) => changes.applyTo(n));
  const onNodeDragStop: OnNodeDrag = (_, __, dragged) =>
    dragged.forEach((n) => setPosition(n.id, n.position));

  return (
    <div className="vc-app">
      <AppSidebar />
      <div className="vc-main">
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
      </div>
      <Toast />
    </div>
  );
}

function TopBar() {
  const title = useStudio((s) => s.title);
  const setTitle = useStudio((s) => s.setTitle);
  const credits = useStudio((s) => s.credits);
  const script = useStudio((s) => s.script);
  const character = useStudio((s) => s.character);
  const captionStyle = useStudio((s) => s.exportSettings.captionStyle);
  const video = useStudio((s) => s.video);
  const makeVideo = useStudio((s) => s.makeVideo);

  const scenes = script?.scenes ?? [];
  const cost = videoCost(scenes.length);
  const blocked = character.kind === "custom" && !character.consent;
  const empty = scenes.some((sc) => !sc.dialogue.trim());
  const making = video.status === "making";
  const upToDate =
    video.status === "ready" &&
    video.madeFor === videoInputHash(script, character, captionStyle);
  const label = making
    ? "Making your video…"
    : upToDate
      ? "Video ready"
      : "Make my video";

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
            making ||
            upToDate ||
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
                  : credits < cost
                    ? `Needs ${cost} credits: click to add more`
                    : undefined
          }
          onClick={() => void makeVideo()}
        >
          {label}
          {scenes.length > 0 && !making && !upToDate && <Credits n={cost} />}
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
