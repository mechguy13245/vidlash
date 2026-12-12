"use client";
import { memo } from "react";
import { COST } from "@/lib/canvas/presets";
import { assetsPlan, useStudio } from "@/lib/canvas/store";
import { Credits, NodeShell } from "./parts";

/**
 * Step 04. After the script and character are approved, every scene gets its
 * voice and image here. The user can look at each frame and re-make one image
 * before paying for the render. Changed scenes are flagged and only they are
 * re-made.
 */
function AssetsNode() {
  const script = useStudio((s) => s.script);
  const character = useStudio((s) => s.character);
  const assets = useStudio((s) => s.assets);
  const generateAssets = useStudio((s) => s.generateAssets);
  const redoImage = useStudio((s) => s.redoImage);

  const plan = assetsPlan(script, assets, character);
  const making = assets.status === "making";
  const hasAny = assets.scenes.length > 0;
  const changed = plan.rows.filter((r) => r.status !== "ready").length;
  const blocked = character.kind === "custom" && !character.consent;
  const empty = plan.rows.some((r) => !r.scene.dialogue.trim());
  const total = Math.round(assets.scenes.reduce((sum, a) => sum + a.seconds + a.pauseAfterMs / 1000, 0));
  const scriptReady = useStudio((s) => s.scriptStatus === "ready" && !!s.script);
  const tone = !scriptReady ? "locked" : making ? "busy" : plan.ready ? "ready" : hasAny && changed ? "stale" : assets.status === "failed" ? "failed" : "default";

  const label = making
    ? "Making assets…"
    : !hasAny
      ? "Generate assets"
      : changed
        ? `Update ${changed} scene${changed > 1 ? "s" : ""}`
        : "Assets are up to date";

  return (
    <NodeShell step="04" title="Assets" tone={tone} wide badge={script ? `${plan.rows.length} scenes${total ? ` · ~${total}s` : ""}` : undefined}>
      {!script ? (
        <div className="vc-empty">
          <strong>Images and voice for each scene</strong>
          <span>Opens when your script is ready.</span>
        </div>
      ) : (
        <>
          {making && (
            <div className="vc-assets-status" role="status">
              <strong>{assets.stage ? `${assets.stage.charAt(0).toUpperCase()}${assets.stage.slice(1)}…` : "Starting…"}</strong>
              <div className="vc-progress">
                <span style={{ width: `${Math.max(4, assets.progress)}%` }} />
              </div>
            </div>
          )}
          <ol className="vc-assets nodrag" aria-label="Scene assets">
            {plan.rows.map((row, i) => {
              const busy = making && assets.making.includes(row.scene.id);
              const a = row.asset;
              return (
                <li key={row.scene.id} className={`vc-asset vc-asset-${busy ? "busy" : row.status}`}>
                  <div className="vc-asset-frame">
                    {a && !busy ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={a.image} alt={`Scene ${i + 1}`} loading="lazy" />
                    ) : (
                      <span className={busy ? "vc-asset-shimmer" : "vc-asset-blank"} aria-hidden="true" />
                    )}
                    <span className="vc-asset-num">{i + 1}</span>
                    {a && !busy && <span className="vc-asset-len">{(a.seconds + a.pauseAfterMs / 1000).toFixed(1)}s</span>}
                    {!busy && row.status === "changed" && (
                      <span className="vc-asset-flag" title={row.voice && row.image ? "Line and visual changed" : row.voice ? "Line changed: voice will be re-recorded" : "Visual changed: image will be re-made"}>
                        Changed
                      </span>
                    )}
                    {a && !busy && !making && (
                      <button
                        type="button"
                        className="vc-asset-redo"
                        title={`New image for scene ${i + 1} (${COST.visuals} credit)`}
                        onClick={() => void redoImage(row.scene.id)}
                      >
                        ↻ New image
                      </button>
                    )}
                  </div>
                  <p className="vc-asset-line" title={row.scene.dialogue}>
                    {row.scene.dialogue || <em>No dialogue</em>}
                  </p>
                </li>
              );
            })}
          </ol>
        </>
      )}

      <button
        type="button"
        className="vc-primary nodrag"
        disabled={!scriptReady || making || blocked || empty || plan.ready}
        onClick={() => void generateAssets()}
      >
        {label}
        {!making && script && !plan.ready && <Credits n={plan.cost} />}
      </button>
      <p className={blocked || (hasAny && changed) || assets.error ? "vc-warn" : "vc-hint"}>
        {blocked
          ? "Confirm image rights in the Character node first."
          : empty
            ? "Every scene needs dialogue."
            : assets.error && !making
              ? assets.error
              : hasAny && changed
                ? "Only the changed scenes are re-made. The rest keep their images and voice."
                : plan.ready
                  ? "Happy with every frame? Make the video. Don't like one? Hover it for a new image."
                  : "Generating assets approves the script and character. Each scene gets its voice and an image."}
      </p>
    </NodeShell>
  );
}

export default memo(AssetsNode);
