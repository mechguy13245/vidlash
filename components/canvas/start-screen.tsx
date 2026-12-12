"use client";
import { COST, TONES } from "@/lib/canvas/presets";
import { useStudio } from "@/lib/canvas/store";
import { CharacterPicker } from "./character-node";
import { Chips, Credits } from "./parts";

const EXAMPLES = ["How JWT authentication works", "How Docker works", "The water cycle", "Why the sky is blue"];

/**
 * The first screen of a new explainer: everything we need from the user, on
 * one page. Submitting opens the canvas with the topic and character filled in
 * and the script already being written.
 */
export default function StartScreen() {
  const brief = useStudio((s) => s.brief);
  const character = useStudio((s) => s.character);
  const updateBrief = useStudio((s) => s.updateBrief);
  const start = useStudio((s) => s.start);

  const needsConsent = character.kind === "custom" && !character.consent;
  const ready = brief.topic.trim().length >= 3 && !needsConsent;

  return (
    <div className="vc-start">
      <form
        className="vc-start-card"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) start();
        }}
      >
        <header className="vc-start-head">
          <h1>What should we explain?</h1>
          <p>Give us a topic and pick who explains it. We’ll write the script and open your studio.</p>
        </header>

        <section className="vc-start-section">
          <label className="vc-label" htmlFor="vc-start-topic">
            Topic
          </label>
          <textarea
            id="vc-start-topic"
            className="vc-field vc-start-topic"
            rows={2}
            maxLength={140}
            autoFocus
            placeholder="e.g. How JWT authentication works"
            value={brief.topic}
            onChange={(e) => updateBrief({ topic: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (ready) start();
              }
            }}
          />
          <div className="vc-examples">
            {EXAMPLES.map((ex) => (
              <button key={ex} type="button" onClick={() => updateBrief({ topic: ex })}>
                {ex}
              </button>
            ))}
          </div>
        </section>

        <section className="vc-start-row">
          <div>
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
          </div>
          <div>
            <span className="vc-label">Tone</span>
            <Chips label="Tone" value={brief.tone} options={TONES} onChange={(tone) => updateBrief({ tone })} />
          </div>
        </section>

        <section className="vc-start-section">
          <span className="vc-label">Character</span>
          <CharacterPicker />
        </section>

        <button type="submit" className="vc-primary vc-start-go" disabled={!ready}>
          Write my script <Credits n={COST.script} />
        </button>
        <p className="vc-hint vc-start-note">You can change anything later on the canvas.</p>
      </form>
    </div>
  );
}
