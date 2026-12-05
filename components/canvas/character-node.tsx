"use client";
import { memo, useState, type ChangeEvent } from "react";
import { EMOTIONS, PRESETS, VOICES } from "@/lib/canvas/presets";
import { useStudio } from "@/lib/canvas/store";
import { Avatar, Chips, NodeShell, speak } from "./parts";

async function resizeImage(file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024)
    throw new Error("Use a JPG, PNG or WebP under 8 MB.");
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * ratio);
  canvas.height = Math.round(bitmap.height * ratio);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

function CharacterNode() {
  const character = useStudio((s) => s.character);
  const voice = useStudio((s) => s.voice);
  const setCharacter = useStudio((s) => s.setCharacter);
  const setVoice = useStudio((s) => s.setVoice);
  const [error, setError] = useState("");

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setError("");
      const image = await resizeImage(file);
      setCharacter({ kind: "custom", name: "My character", image, consent: false });
      setVoice({ voiceId: "narrator" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read that image.");
    }
  };

  const custom = character.kind === "custom" ? character : null;
  const sample =
    "Okay, listen up. This is going to make a lot more sense in about sixty seconds.";

  return (
    <NodeShell step="03" title="Character & voice" input={false}>
      <div className="vc-presets nodrag">
        {PRESETS.map((p) => {
          const active = character.kind === "preset" && character.presetId === p.id;
          return (
            <button
              key={p.id}
              type="button"
              className={active ? "active" : ""}
              aria-pressed={active}
              onClick={() => {
                setCharacter({ kind: "preset", presetId: p.id });
                setVoice({ voiceId: p.voiceId });
              }}
            >
              <Avatar character={{ kind: "preset", presetId: p.id }} size={40} />
              <span>
                <strong>{p.name}</strong>
                <small>{p.tagline}</small>
              </span>
            </button>
          );
        })}
      </div>

      <div className={`vc-upload nodrag ${custom ? "active" : ""}`}>
        {custom ? (
          <>
            <Avatar character={custom} size={40} />
            <div className="vc-upload-fields">
              <input
                className="vc-field vc-field-small"
                aria-label="Character name"
                value={custom.name}
                onChange={(e) => setCharacter({ ...custom, name: e.target.value })}
              />
              <label className="vc-check">
                <input
                  type="checkbox"
                  checked={custom.consent}
                  onChange={(e) => setCharacter({ ...custom, consent: e.target.checked })}
                />
                I own this image or have permission to use it, and it isn’t a real person without their consent.
              </label>
            </div>
          </>
        ) : (
          <label className="vc-upload-button">
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} />
            ⬆ Upload your own character
          </label>
        )}
      </div>
      {error && <p className="vc-error">{error}</p>}

      <label className="vc-label" htmlFor="vc-voice">
        Voice
      </label>
      <div className="vc-row nodrag">
        <select
          id="vc-voice"
          className="vc-field vc-field-small"
          value={voice.voiceId}
          onChange={(e) => setVoice({ voiceId: e.target.value })}
        >
          {VOICES.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="vc-secondary"
          onClick={() => speak(sample, voice.voiceId, voice.speed)}
        >
          ▶ Preview
        </button>
      </div>

      <label className="vc-label" htmlFor="vc-speed">
        Speed · {voice.speed.toFixed(2)}×
      </label>
      <input
        id="vc-speed"
        className="vc-range nodrag"
        type="range"
        min={0.8}
        max={1.25}
        step={0.05}
        value={voice.speed}
        onChange={(e) => setVoice({ speed: Number(e.target.value) })}
      />

      <span className="vc-label">Emotion</span>
      <Chips
        label="Emotion"
        value={voice.emotion}
        options={EMOTIONS}
        onChange={(emotion) => setVoice({ emotion })}
      />
      <p className="vc-hint">Preview uses your browser’s voice. Real voices arrive with the backend.</p>
      {custom && !custom.consent && (
        <p className="vc-warn">Confirm image rights before generating scenes.</p>
      )}
    </NodeShell>
  );
}

export default memo(CharacterNode);
