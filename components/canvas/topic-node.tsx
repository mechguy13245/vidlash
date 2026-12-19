"use client";
import { memo } from "react";
import { IDEA_COST } from "@/lib/billing/pricing";
import { TONES } from "@/lib/canvas/presets";
import { useStudio } from "@/lib/canvas/store";
import { topicIssue } from "@/lib/lessons/messages";
import { EXAMPLES } from "@/lib/lessons/types";
import { Chips, Credits, teachingStudio, NodeShell } from "./parts";
import { IdeaPricing, useStartIdea } from "./studio-billing";

function TopicNode() {
  const brief = useStudio((s) => s.brief);
  const status = useStudio((s) => s.scriptStatus);
  const hasScript = useStudio((s) => !!s.script);
  const rendering = useStudio((s) => s.assets.status === "making" || s.video.status === "making");
  const updateBrief = useStudio((s) => s.updateBrief);
  const { start, loading, needsPlan } = useStartIdea();
  const writing = status === "writing";
  const portrait = useStudio((s) => teachingStudio && s.character.kind === "custom");

  const issue = topicIssue(brief.topic);

  return (
    <NodeShell step="01" title="Topic" input={false} tone={writing ? "busy" : "default"}>
      <label className="vc-label" htmlFor="vc-topic">
        What should we explain?
      </label>
      <textarea
        id="vc-topic"
        className="vc-field nodrag"
        rows={3}
        aria-invalid={!!issue}
        aria-describedby={issue ? "topic-error" : undefined}
        placeholder={EXAMPLES[0]}
        value={brief.topic}
        onChange={(e) => updateBrief({ topic: e.target.value })}
      />
      {issue && <p id="topic-error" className="vc-warn" role="status">{issue}</p>}
      <div className="vc-examples nodrag">
        {EXAMPLES.map((ex, i) => (
          <button key={ex} type="button" onClick={() => updateBrief({ topic: ex })}>
            {["Rainbows", "Thunder", "Metal and wood", "Bread"][i]}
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

      {!teachingStudio && (
        <>
          <span className="vc-label">Tone</span>
          <Chips
            label="Tone"
            value={brief.tone}
            options={TONES}
            onChange={(tone) => updateBrief({ tone })}
          />
          <p className="vc-hint">{TONES.find((t) => t.id === brief.tone)?.hint}</p>
        </>
      )}

      <div className="vc-row vc-meta">
        <span>Language</span>
        <strong>English</strong>
      </div>

      <button
        type="button"
        className="vc-primary nodrag"
        aria-describedby="vc-idea-pricing"
        aria-haspopup={needsPlan ? "dialog" : undefined}
        disabled={writing || rendering || loading || (!needsPlan && (!brief.topic.trim() || !!issue || portrait))}
        onClick={() => void start()}
      >
        {writing ? "Writing your script…" : needsPlan ? "View plans" : hasScript ? "Rewrite script" : "Write script"}
        {!writing && <Credits n={IDEA_COST} toStart={needsPlan} />}
      </button>
      <IdeaPricing />
    </NodeShell>
  );
}

export default memo(TopicNode);
