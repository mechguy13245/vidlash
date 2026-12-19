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
  type ReactFlowInstance,
} from "@xyflow/react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { assetsPlan, currentPreviewId, useStudio } from "@/lib/canvas/store";
import { takePendingTopic } from "@/lib/pending-topic";
import AppSidebar from "./app-sidebar";
import AssetsNode from "./assets-node";
import CharacterNode from "./character-node";
import ExportNode from "./export-node";
import { scriptIssue } from "@/lib/canvas/validation";
import { Credits, teachingStudio } from "./parts";
import ScriptNode from "./script-node";
import StartScreen from "./start-screen";
import { StudioBilling } from "./studio-billing";
import TopicNode from "./topic-node";
import PrivateDraftBoundary from "@/components/private-draft-boundary";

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
  character: { x: 0, y: 750 },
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

const compactQuery = "(max-width: 1024px)";
function subscribeToLayout(update: () => void) {
  const media = window.matchMedia(compactQuery);
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}

const steps = [
  { id: "topic", label: "Topic", Panel: TopicNode },
  { id: "character", label: teachingStudio ? "Style" : "Character", Panel: CharacterNode },
  { id: "script", label: "Script", Panel: ScriptNode },
  { id: "assets", label: "Assets", Panel: AssetsNode },
  { id: "video", label: "Video", Panel: ExportNode },
];

function goToStep(id: string) {
  const target = document.getElementById(`vc-step-${id}`);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: "start" });
}

function StepLinks({ jump }: { jump: (id: string) => void }) {
  return (
    <nav className="vc-jump" aria-label="Jump to a step">
      {steps.map(({ id, label }) => (
        <button key={id} type="button" onClick={() => jump(id)}>
          {label}
        </button>
      ))}
    </nav>
  );
}

/** Reuse the editors at full size, without a zoomable canvas intercepting touch. */
function CompactStudio({ workingOn }: { workingOn: string | undefined }) {
  useEffect(() => {
    if (workingOn) goToStep(workingOn);
  }, [workingOn]);

  return (
    <>
      <StepLinks jump={goToStep} />
      <div className="vc-panels">
        {steps.map(({ id, label, Panel }) => (
          <section key={id} id={`vc-step-${id}`} aria-label={label} tabIndex={-1}>
            <Panel />
          </section>
        ))}
      </div>
    </>
  );
}

export default function CanvasApp() {
  return <PrivateDraftBoundary clear={clearStudioDraft}><StudioBilling><StudioWorkspace /></StudioBilling></PrivateDraftBoundary>;
}

function clearStudioDraft() {
  useStudio.getState().reset();
}

function StudioWorkspace() {
  const compact = useSyncExternalStore(
    subscribeToLayout,
    () => window.matchMedia(compactQuery).matches,
    () => false,
  );
  useEffect(() => {
    const state = useStudio.getState();
    try {
      const topic = takePendingTopic();
      if (!state.started && topic) state.updateBrief({ topic });
    } catch { /* Storage may be disabled. */ }
    const timer = window.setTimeout(() => {
      void state.resumeScript();
      void state.resumeAssets();
      void state.resumeVideo();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  const writing = useStudio((s) => s.scriptStatus === "writing");
  const assetsBusy = useStudio((s) => s.assets.status === "making");
  const making = useStudio((s) => s.video.status === "making");
  const openingStep = useStudio((s) => {
    if (s.scriptStatus === "writing") return "script";
    if (s.assets.status === "making") return "assets";
    if (s.video.status === "making" || s.video.status === "ready") return "final";
    return s.script ? "script" : "topic";
  });
  const [nodes, setNodes] = useState<Node[]>(() => buildNodes([]));
  const flow = useRef<ReactFlowInstance | null>(null);
  function jump(id: string) {
    if (compact) return goToStep(id);
    const node = flow.current?.getNode(id === "video" ? "final" : id);
    if (!node) return;
    void flow.current?.fitView({
      nodes: [node],
      padding: 0.06,
      maxZoom: 1.12,
      duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 220,
    });
  }
  // The final scene list and player can be taller than their progress indicators.
  const currentStep = writing ? "script" : assetsBusy ? "assets" : making ? "final" : undefined;
  const previousStep = useRef<string | undefined>(undefined);
  useEffect(() => {
    const target = currentStep || previousStep.current;
    previousStep.current = currentStep;
    if (compact || !target) return;
    const frame = requestAnimationFrame(() => {
      const node = flow.current?.getNode(target);
      if (node) void flow.current?.fitView({ nodes: [node], padding: 0.06, maxZoom: 1.12 });
    });
    return () => cancelAnimationFrame(frame);
  }, [compact, currentStep]);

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
            <TopBar onView={jump} />
            <DraftRecovery onView={jump} />
            {compact ? (
              <CompactStudio workingOn={making ? "video" : assetsBusy ? "assets" : writing ? "script" : undefined} />
            ) : (
              <div className="vc-canvas">
                <StepLinks jump={jump} />
                <div className="vc-viewport">
                  <ReactFlow
                    onInit={(instance) => { flow.current = instance; }}
                    nodes={nodes}
                    edges={edges}
                    nodeTypes={nodeTypes}
                    onNodesChange={onNodesChange}
                    onNodeDragStop={onNodeDragStop}
                    nodesConnectable={false}
                    deleteKeyCode={null}
                    fitView
                    fitViewOptions={{ nodes: [{ id: openingStep }], padding: 0.06, maxZoom: 1.12 }}
                    minZoom={0.2}
                    maxZoom={1.5}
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
            )}
          </>
        )}
      </div>
      <Toast />
    </div>
  );
}

/** Browser drafts outlive in-memory jobs. A missing job is different from
 * a transient connection failure, so a restart is always user initiated. */
function DraftRecovery({ onView }: { onView: (step: string) => void }) {
  const script = useStudio((s) => s.script);
  const writing = useStudio((s) => s.scriptStatus === "writing");
  const scriptError = useStudio((s) => s.scriptError);
  const missingJob = useStudio((s) =>
    [s.video.error, s.assets.error].some((message) => /lost track|not found/i.test(message || "")),
  );
  const [missingId, setMissingId] = useState<string>();
  const id = script?.runId;
  useEffect(() => {
    if (!teachingStudio || !id) return;
    const controller = new AbortController();
    void fetch(`/api/runs/${encodeURIComponent(id)}`, { signal: controller.signal, cache: "no-store" })
      .then((response) => {
        if (response.status === 404) setMissingId(id);
      })
      .catch(() => { /* Never discard a draft because of a connection issue. */ });
    return () => controller.abort();
  }, [id]);

  if (writing) return null;
  if (script && id && missingId !== id && !missingJob) {
    return scriptError ? <p className="vc-warn text-center" role="alert">{scriptError} Your original script is saved.</p> : null;
  }
  function restart() {
    const { reset, brief, updateBrief } = useStudio.getState();
    if (script && !window.confirm("Restart with your prompt? This clears the current script and scene edits.")) return;
    reset();
    updateBrief(brief);
  }
  return (
    <aside role={scriptError ? "alert" : "status"} className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-[#f4e6df] px-3 py-2 text-center text-sm">
      <span>{script ? "Session expired. Your draft is still here." : scriptError || "Script interrupted."}</span>
      {script && (
        <button type="button" className="font-semibold underline" onClick={() => onView("script")}>
          View script
        </button>
      )}
      {teachingStudio && <Link href="/#videos" className="font-semibold underline">My videos</Link>}
      <button type="button" className="vc-secondary text-sm" onClick={restart}>
        {script ? "Restart with prompt" : "Back to prompt"}
      </button>
    </aside>
  );
}

/** The top bar always offers the next step: assets first, then the video. */
function TopBar({ onView }: { onView: (step: string) => void }) {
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
  const blocked = character.kind === "custom" && (teachingStudio || !character.consent);
  const issue = script && scriptIssue(scenes, teachingStudio);
  const writing = useStudio((s) => s.scriptStatus === "writing");
  const busy = writing || assets.status === "making" || video.status === "making";
  const upToDate = currentPreviewId(video, script, character, captionStyle, assets);
  const assetsStep = !plan.ready;
  const label =
    assets.status === "making"
      ? "Making assets…"
      : video.status === "making"
        ? "Making preview…"
        : assetsStep
          ? assets.scenes.length
            ? "Update assets"
            : "Generate assets"
          : upToDate
            ? "Play preview"
            : video.status === "ready" ? "Remake preview" : "Make preview";

  return (
    <header className="vc-topbar">
      <input
        className="vc-title"
        aria-label="Project title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      {process.env.NEXT_PUBLIC_VIDLASH_OFFLINE !== "1" && <ProviderBadge />}
      <div className="vc-topbar-actions">
        <button
          type="button"
          className="vc-primary vc-primary-small"
          disabled={
            !scenes.length ||
            busy ||
            blocked ||
            !!issue
          }
          title={
            blocked
              ? teachingStudio ? "Remove the portrait in Style first" : "Confirm image rights in the Character first"
              : issue
                ? issue
                : !scenes.length
                  ? "Write a script first"
                  : undefined
          }
          onClick={() => {
            onView(assetsStep ? "assets" : "video");
            if (assetsStep) void generateAssets();
            else if (!upToDate) void makeVideo();
            else {
              const player = document.querySelector<HTMLVideoElement>("#vc-preview");
              if (player) {
                player.currentTime = 0;
                void player.play().catch(() => player.focus({ preventScroll: true }));
              }
            }
          }}
        >
          {label}
          {scenes.length > 0 && !busy && !(!assetsStep && upToDate) && (
            <Credits n={0} />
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

type Health = { llm: string; voice: string; visuals: string; studioEngine?: string; studioAvailable?: boolean };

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
  if (health.studioEngine === "teaching" && health.studioAvailable)
    return <span className="vc-demo">Illustrations · System narration</span>;
  const mocked = [
    health.llm === "mock" && "script",
    health.voice === "mock" && "voice",
    health.visuals === "mock" && "visuals",
  ].filter(Boolean);
  if (!mocked.length && health.studioAvailable !== false) return null;
  return (
    <span
      className="vc-demo"
      title="Use Quick video instead."
    >
      Studio unavailable
    </span>
  );
}
