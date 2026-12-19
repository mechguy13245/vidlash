"use client";
import { memo, useState, type ChangeEvent } from "react";
import { PRESETS } from "@/lib/canvas/presets";
import { useStudio } from "@/lib/canvas/store";
import { Avatar, localStudio, NodeShell } from "./parts";

async function resizeImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * ratio);
  canvas.height = Math.round(bitmap.height * ratio);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

/** Presets plus "upload your own" with an image-rights check. Used by the start screen and the Character node. */
export function CharacterPicker({ compact = false }: { compact?: boolean }) {
  const character = useStudio((s) => s.character);
  const setCharacter = useStudio((s) => s.setCharacter);
  const [error, setError] = useState("");

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || !file.size || file.size > 8 * 1024 * 1024) {
      setError("Use a JPG, PNG or WebP up to 8 MB.");
      return;
    }
    try {
      setError("");
      const image = await resizeImage(file);
      setCharacter({ kind: "custom", name: "My character", image, consent: false });
    } catch {
      setError("Can’t open this image. Try another file.");
    }
  };

  const custom = character.kind === "custom" ? character : null;

  return (
    <>
      <div className={`vc-presets nodrag ${compact ? "" : "vc-presets-grid"}`}>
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
      {custom && !custom.consent && <p className="vc-warn">Confirm image rights to continue.</p>}
    </>
  );
}

/** A draft created in an online studio can still contain a custom portrait. */
export function LocalPortraitNotice() {
  const custom = useStudio((s) => s.character.kind === "custom");
  const setCharacter = useStudio((s) => s.setCharacter);
  if (!custom) return null;
  return (
    <div className="vc-warn">
      Remove the portrait to use illustrations.
      <button type="button" className="vc-secondary nodrag" onClick={() => setCharacter({ kind: "preset", presetId: PRESETS[0].id })}>
        Remove portrait
      </button>
    </div>
  );
}

function CharacterNode() {
  if (localStudio) {
    return (
      <NodeShell step="02" title="Style" input={false}>
        <LocalPortraitNotice />
        <div className="vc-row vc-meta"><span>Video</span><strong>Vertical · 9:16</strong></div>
        <div className="vc-row vc-meta"><span>Visuals</span><strong>Illustrations</strong></div>
        <div className="vc-row vc-meta"><span>Captions</span><strong>On</strong></div>
      </NodeShell>
    );
  }
  return (
    <NodeShell step="02" title="Character" input={false}>
      <CharacterPicker compact />
      <p className="vc-hint">Changing the character also changes the voice.</p>
    </NodeShell>
  );
}

export default memo(CharacterNode);
