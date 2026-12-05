"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { CAPTION_STYLES, MUSIC_TRACKS, isTalkingScene } from "@/lib/canvas/presets";
import type { Character, ExportSettings, Scene, Word } from "@/lib/canvas/types";
import { Avatar } from "./parts";

type Timed = { scene: Scene; start: number; end: number; index: number };

/**
 * Lightweight stand-in for the Remotion Player: same layout and caption
 * logic, no audio. Swapped for @remotion/player in Milestone 5.
 */
export default function PreviewPlayer({
  scenes,
  character,
  settings,
}: {
  scenes: Scene[];
  character: Character;
  settings: ExportSettings;
}) {
  const timeline = useMemo(() => {
    const out: Timed[] = [];
    for (let index = 0; index < scenes.length; index++) {
      const start = out[index - 1]?.end ?? 0;
      const scene = scenes[index];
      out.push({ scene, start, end: start + (scene.seconds ?? 3), index });
    }
    return out;
  }, [scenes]);
  const total = timeline.at(-1)?.end ?? 0;

  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const raf = useRef(0);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setTime((t) => {
        const next = t + dt;
        if (next >= total) {
          setPlaying(false);
          return total;
        }
        return next;
      });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [playing, total]);

  const current =
    timeline.find((t) => time >= t.start && time < t.end) ?? timeline.at(-1);
  if (!current) return null;

  const local = time - current.start;
  const words = current.scene.words ?? [];
  const perPage =
    CAPTION_STYLES.find((c) => c.id === settings.captionStyle)?.wordsPerPage ?? 3;
  const activeIndex = words.findIndex((w) => local >= w.start && local < w.end + 0.08);
  const pageStart =
    Math.floor(Math.max(0, activeIndex === -1 ? lastSpoken(words, local) : activeIndex) / perPage) *
    perPage;
  const page = words.slice(pageStart, pageStart + perPage);
  const talking = isTalkingScene(current.index, timeline.length);
  const zoom = 1 + (local / (current.end - current.start)) * 0.06;

  const toggle = () => {
    if (time >= total) setTime(0);
    setPlaying((p) => !p);
  };

  return (
    <div className="vc-player">
      <div className="vc-screen">
        {current.scene.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={current.scene.image} alt="" style={{ transform: `scale(${zoom})` }} />
        )}
        <div className="vc-screen-shade" />
        <div className={`vc-screen-character ${talking ? "talking" : "still"}`}>
          <Avatar character={character} size={talking ? 92 : 64} talking={talking && playing} />
        </div>
        <div className={`vc-cap vc-cap-${settings.captionStyle}`}>
          {page.map((w, i) => (
            <span key={pageStart + i} className={pageStart + i === activeIndex ? "on" : ""}>
              {settings.captionStyle === "minimal" ? w.text : w.text.replace(/[.,!?;:]$/, "")}{" "}
            </span>
          ))}
        </div>
        {settings.music && (
          <span className="vc-screen-music">
            ♪ {MUSIC_TRACKS.find((m) => m.id === settings.musicTrack)?.label} · {settings.volume}%
          </span>
        )}
      </div>
      <div className="vc-player-bar nodrag">
        <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
          {playing ? "❚❚" : "▶"}
        </button>
        <input
          type="range"
          min={0}
          max={total}
          step={0.05}
          value={time}
          aria-label="Seek"
          onChange={(e) => setTime(Number(e.target.value))}
        />
        <span>
          {fmt(time)} / {fmt(total)}
        </span>
      </div>
    </div>
  );
}

function lastSpoken(words: Word[], t: number) {
  let idx = 0;
  words.forEach((w, i) => {
    if (w.start <= t) idx = i;
  });
  return idx;
}

function fmt(s: number) {
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}
