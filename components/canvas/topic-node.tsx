"use client";
import { memo } from "react";
import { COST, TONES } from "@/lib/canvas/presets";
import { useStudio } from "@/lib/canvas/store";
import { Chips, Credits, NodeShell } from "./parts";

const EXAMPLES = [
  "How JWT authentication works",
  "How Docker works",
  "The water cycle",
  "Why the sky is blue",
];

function TopicNode() {
  const brief = useStudio((s) => s.brief);
  const status = useStudio((s) => s.scriptStatus);
  const hasScript = useStudio((s) => !!s.script);
  const anyGenerated = useStudio(
    (s) => !!s.script?.scenes.some((sc) => sc.generatedHash),
  );
  const updateBrief = useStudio((s) => s.updateBrief);
  const writeScript = useStudio((s) => s.writeScript);
  const writing = status === "writing";

  const onWrite = () => {
    if (
      anyGenerated &&
      !window.confirm(
        "Rewriting replaces the script and its scenes. Generated scenes will be discarded. Continue?",
      )
    )
      return;
    void writeScript();
  };

  return (
    <NodeShell step="01" title="Topic" input={false} tone={writing ? "busy" : "default"}>
      <label className="vc-label" htmlFor="vc-topic">
        What should we explain?
      </label>
      <textarea
        id="vc-topic"
        className="vc-field nodrag"
        rows={3}
        maxLength={200}
        placeholder="e.g. How JWT authentication works"
        value={brief.topic}
        onChange={(e) => updateBrief({ topic: e.target.value })}
      />
      <div className="vc-examples nodrag">
        {EXAMPLES.map((ex) => (
          <button key={ex} type="button" onClick={() => updateBrief({ topic: ex })}>
            {ex}
          </button>
        ))}
      </div>

      <span className="vc-label">Length</span>
      <Chips
        label="Length"
        value={brief.duration}
        options={[
          { id: 30, label: "30 sec" },
          { id: 60, label: "60 sec" },
        ]}
        onChange={(duration) => updateBrief({ duration })}
      />

      <span className="vc-label">Tone</span>
      <Chips
        label="Tone"
        value={brief.tone}
        options={TONES}
        onChange={(tone) => updateBrief({ tone })}
      />
      <p className="vc-hint">{TONES.find((t) => t.id === brief.tone)?.hint}</p>

      <div className="vc-row vc-meta">
        <span>Language</span>
        <strong>English</strong>
      </div>

      <button
        type="button"
        className="vc-primary nodrag"
        disabled={!brief.topic.trim() || writing}
        onClick={onWrite}
      >
        {writing ? "Writing your script…" : hasScript ? "Rewrite script" : "Write my script"}
        {!writing && <Credits n={COST.script} />}
      </button>
    </NodeShell>
  );
}

export default memo(TopicNode);
