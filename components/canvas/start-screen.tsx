"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { IDEA_COST } from "@/lib/billing/pricing";
import { TONES } from "@/lib/canvas/presets";
import { useStudio } from "@/lib/canvas/store";
import { CharacterPicker, LocalPortraitNotice } from "./character-node";
import { Chips, Credits, localStudio as local } from "./parts";
import { IdeaPricing, useStartIdea } from "./studio-billing";

import { EXAMPLES } from "@/lib/lessons/types";
import { topicIssue } from "@/lib/lessons/messages";

/**
 * The first screen of a new explainer: everything we need from the user, on
 * one page. Submitting opens the canvas with the topic and character filled in
 * and the script already being written.
 */
export default function StartScreen() {
  const [demoMode, setDemoMode] = useState(false);
  const error = useStudio((s) => s.scriptError);
  const brief = useStudio((s) => s.brief);
  const character = useStudio((s) => s.character);
  const updateBrief = useStudio((s) => s.updateBrief);
  const { start, loading, needsPlan } = useStartIdea();

  useEffect(() => {
    if (local) return;
    fetch("/api/health").then((response) => response.ok ? response.json() : null)
      .then((health) => setDemoMode(health?.llm !== "claude" || health?.voice !== "elevenlabs" || health?.visuals !== "fal" || health?.storage !== "cloudinary"))
      .catch(() => setDemoMode(true));
  }, []);

  const needsConsent = character.kind === "custom" && (local || !character.consent);
  const issue = topicIssue(brief.topic);
  const ready = !loading && !demoMode && (needsPlan || (!!brief.topic.trim() && !issue && !needsConsent));
  const length = (
    <div className="vc-start-section">
      <span className="vc-label">Length</span>
      <Chips
        label="Length"
        value={brief.duration}
        options={[{ id: 30, label: "30 sec" }, { id: 60, label: "60 sec" }]}
        onChange={(duration) => updateBrief({ duration })}
      />
    </div>
  );

  return (
    <div className="vc-start">
      <form
        className="vc-start-card"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) void start();
        }}
      >
        <header className="vc-start-head">
          <h1>What’s your topic?</h1>
          <IdeaPricing />
          {demoMode && <p role="note">Studio is unavailable. <Link href="/">Use the video creator</Link></p>}
        </header>

        <section className="vc-start-section">
          <label className="sr-only" htmlFor="vc-start-topic">
            Your prompt
          </label>
          <textarea
            id="vc-start-topic"
            className="vc-field vc-start-topic"
            rows={2}
            aria-invalid={!!issue}
            aria-describedby={issue ? "start-error vc-idea-pricing" : "vc-idea-pricing"}
            autoFocus
            placeholder="Ask a question or describe a topic"
            value={brief.topic}
            onChange={(e) => updateBrief({ topic: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (ready) void start();
              }
            }}
          />
          {error && <p className="vc-warn" role="alert">{error}</p>}
          {issue && <p role="status" className="vc-warn" id="start-error">{issue}</p>}
          <div className="vc-examples">
            {EXAMPLES.map((ex, i) => (
              <button key={ex} type="button" onClick={() => updateBrief({ topic: ex })}>
                {["Rainbows", "Thunder", "Metal and wood", "Bread"][i]}
              </button>
            ))}
          </div>
        </section>

        {local && <LocalPortraitNotice />}
        {local ? length : (
          <details className="vc-start-options">
            <summary>Video options</summary>
            <section className="vc-start-row">
              {length}
              <div>
                <span className="vc-label">Tone</span>
                <Chips label="Tone" value={brief.tone} options={TONES} onChange={(tone) => updateBrief({ tone })} />
              </div>
            </section>
            <section className="vc-start-section">
              <span className="vc-label">Character</span>
              <CharacterPicker />
            </section>
          </details>
        )}

        <button type="submit" className="vc-primary vc-start-go" disabled={!ready}
          aria-describedby="vc-idea-pricing" aria-haspopup={needsPlan ? "dialog" : undefined}>
          {needsPlan ? "View plans" : "Write script"} <Credits n={IDEA_COST} toStart={needsPlan} />
        </button>
      </form>
    </div>
  );
}
