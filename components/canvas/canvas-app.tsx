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
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Brand from "@/components/brand";
import { sceneCost, scenesNeedingWork } from "@/lib/canvas/presets";
import { sceneInputHash, useStudio } from "@/lib/canvas/store";
import { takePendingTopic } from "@/lib/pending-topic";
import CharacterNode from "./character-node";
import ExportNode from "./export-node";
import { Credits } from "./parts";
import SceneNode from "./scene-node";
import ScriptNode from "./script-node";
import TopicNode from "./topic-node";

const nodeTypes = {
  topic: TopicNode,
  script: ScriptNode,
  character: CharacterNode,
  scene: SceneNode,
  export: ExportNode,
};

const COL = { topic: 0, script: 420, scene: 940, export: 1340 };
const SCENE_GAP = 470;

function defaults(id: string, sceneIndex = 0) {
  if (id === "topic") return { x: COL.topic, y: 0 };
  if (id === "character") return { x: COL.topic, y: 640 };
  if (id === "script") return { x: COL.script, y: 0 };
  if (id === "export") return { x: COL.export, y: 0 };
  return { x: COL.scene, y: sceneIndex * SCENE_GAP };
}

function buildNodes(sceneIds: string[], prev: Node[]): Node[] {
  const saved = useStudio.getState().positions;
  const old = new Map(prev.map((n) => [n.id, n]));
  const make = (id: string, type: string, data: Record<string, unknown> = {}, i = 0): Node => ({
    id,
    type,
    data,
    position: old.get(id)?.position ?? saved[id] ?? defaults(id, i),
    selected: old.get(id)?.selected,
    dragHandle: ".vc-node-head",
  });
  return [
    make("topic", "topic"),
    make("character", "character"),
    make("script", "script"),
    ...sceneIds.map((id, i) => make(id, "scene", { sceneId: id }, i)),
    make("export", "export"),
  ];
}

function buildEdges(sceneIds: string[], busy: Set<string>): Edge[] {
  const edges: Edge[] = [{ id: "topic-script", source: "topic", target: "script" }];
  sceneIds.forEach((id) => {
    const animated = busy.has(id);
    edges.push(
      { id: `script-${id}`, source: "script", target: id, animated },
      { id: `character-${id}`, source: "character", target: id, animated, className: "vc-edge-soft" },
      { id: `${id}-export`, source: id, target: "export", animated },
    );
  });
  return edges;
}

export default function CanvasApp() {
  // A topic typed on the landing page (carried through sign-up) fills the brief.
  useEffect(() => {
    const topic = takePendingTopic();
    if (topic) useStudio.getState().updateBrief({ topic });
  }, []);
  const sceneKey = useStudio((s) => s.script?.scenes.map((sc) => sc.id).join(",") ?? "");
  const busyKey = useStudio(
    (s) =>
      s.script?.scenes
        .filter((sc) => sc.status === "generating" || sc.status === "queued")
        .map((sc) => sc.id)
        .join(",") ?? "",
  );
  const sceneIds = useMemo(() => (sceneKey ? sceneKey.split(",") : []), [sceneKey]);
  const [nodes, setNodes] = useState<Node[]>(() => buildNodes(sceneIds, []));
  const edges = useMemo(
    () => buildEdges(sceneIds, new Set(busyKey ? busyKey.split(",") : [])),
    [sceneIds, busyKey],
  );
  const setPosition = useStudio((s) => s.setPosition);

  // Rebuild nodes when scenes are added or removed, keeping positions and selection.
  const [builtFor, setBuiltFor] = useState(sceneKey);
  if (builtFor !== sceneKey) {
    setBuiltFor(sceneKey);
    setNodes((prev) => buildNodes(sceneIds, prev));
  }

  const onNodesChange: OnNodesChange = (changes) => setNodes((n) => changes.applyTo(n));
  const onNodeDragStop: OnNodeDrag = (_, __, dragged) =>
    dragged.forEach((n) => setPosition(n.id, n.position));

  return (
    <div className="vc-app">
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
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.4} color="#d8bfb6" />
          <Controls showInteractive={false} />
          <MiniMap pannable zoomable nodeColor="#ead0c9" maskColor="rgba(250,247,242,.7)" />
        </ReactFlow>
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
  const voice = useStudio((s) => s.voice);
  const generateAll = useStudio((s) => s.generateAll);
  const reset = useStudio((s) => s.reset);

  const scenes = script?.scenes ?? [];
  const todo = scenesNeedingWork(scenes, (sc) => sceneInputHash(sc, character, voice));
  const cost = todo.reduce(
    (n, sc) => n + sceneCost(scenes.indexOf(sc), scenes.length),
    0,
  );
  const blocked = character.kind === "custom" && !character.consent;
  const empty = todo.some((sc) => !sc.dialogue.trim());
  const busy = scenes.filter((sc) => sc.status === "generating" || sc.status === "queued").length;
  const label = !scenes.length
    ? "Generate scenes"
    : busy
      ? `Generating ${busy} scene${busy > 1 ? "s" : ""}…`
      : todo.length
        ? `Generate ${todo.length} scene${todo.length > 1 ? "s" : ""}`
        : "All scenes ready";

  return (
    <header className="vc-topbar">
      <Link href="/" className="vc-topbar-brand" aria-label="VidLash studio">
        <Brand />
      </Link>
      <input
        className="vc-title"
        aria-label="Project title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <span className="vc-demo" title="AI calls are simulated in this build">
        Demo mode · AI simulated
      </span>
      <div className="vc-topbar-actions">
        <span className="vc-balance" title="Demo credit balance">
          ◆ {credits} credits
        </span>
        <button
          type="button"
          className="vc-primary vc-primary-small"
          disabled={!todo.length || busy > 0 || blocked || empty || credits < cost}
          title={
            blocked
              ? "Confirm image rights in the Character node first"
              : empty
                ? "Every scene needs dialogue"
                : undefined
          }
          onClick={() => void generateAll()}
        >
          {label}
          {todo.length > 0 && !busy && <Credits n={cost} />}
        </button>
        <button
          type="button"
          className="vc-ghost"
          onClick={() => {
            if (window.confirm("Start a new project? This clears the current canvas.")) reset();
          }}
        >
          New
        </button>
        <Link href="/account" className="vc-ghost">
          Account
        </Link>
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
