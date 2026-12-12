import { loadFont } from "@remotion/fonts";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { type CaptionStyle, type ExplainerProps, type ExplainerScene, sceneFrames } from "./types";

const FONT = "Archivo Black";
loadFont({ family: FONT, url: staticFile("fonts/ArchivoBlack-Regular.ttf") });

const RED = "#C8203A";
const YELLOW = "#FFD700";

const STYLES: Record<CaptionStyle, { perPage: number; size: number; upper: boolean; highlight: boolean }> = {
  pop: { perPage: 3, size: 92, upper: true, highlight: true },
  hormozi: { perPage: 2, size: 112, upper: true, highlight: true },
  minimal: { perPage: 6, size: 64, upper: false, highlight: false },
};

/** The whole video: scenes back to back. */
export const Explainer: React.FC<ExplainerProps> = ({ scenes, captionStyle }) => {
  const frames = scenes.map(sceneFrames);
  const starts = frames.map((_, i) => frames.slice(0, i).reduce((a, b) => a + b, 0));
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {scenes.map((scene, i) => (
        <Sequence key={i} from={starts[i]} durationInFrames={frames[i]} name={`Scene ${i + 1}`}>
          <Scene scene={scene} captionStyle={captionStyle} frames={frames[i]} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

const Scene: React.FC<{ scene: ExplainerScene; captionStyle: CaptionStyle; frames: number }> = ({ scene, captionStyle, frames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  // Light motion only (no lip-sync, docs/build-plan.md §10): a slow push-in,
  // plus a gentle bob on character shots.
  const zoom = interpolate(frame, [0, frames], [1, 1.08]);
  const bob = scene.showCharacter ? Math.sin(frame / (fps / 1.6)) * 14 : 0;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `translateY(${bob}px) scale(${zoom})` }}>
        <Img src={scene.image} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </AbsoluteFill>
      {scene.audio && <Audio src={scene.audio} />}
      <Captions scene={scene} style={captionStyle} />
      {scene.title && <Title text={scene.title} seconds={Math.min(scene.seconds, 3.2)} />}
    </AbsoluteFill>
  );
};

const clean = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}']/gu, "");

/** Pages of 2–6 words; the spoken word is highlighted and keywords are red. */
const Captions: React.FC<{ scene: ExplainerScene; style: CaptionStyle }> = ({ scene, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const st = STYLES[style];
  const words = scene.words;
  if (!words.length || t < words[0].start) return null;

  // The current page: the one whose first word has started and whose next page hasn't.
  let pageStart = 0;
  for (let i = 0; i < words.length; i += st.perPage) if (words[i].start <= t) pageStart = i;
  const page = words.slice(pageStart, pageStart + st.perPage);
  const pageEnd = words[pageStart + st.perPage]?.start ?? page[page.length - 1].end + 0.25;
  if (t >= pageEnd) return null;

  let active = 0;
  page.forEach((w, j) => {
    if (w.start <= t) active = j;
  });
  const activeStart = Math.round(page[active].start * fps);
  const pop = st.highlight ? spring({ frame: frame - activeStart, fps, config: { damping: 12, stiffness: 220 }, durationInFrames: 8 }) : 1;
  const emphasis = new Set(scene.emphasis.flatMap((e) => e.toLowerCase().split(/\s+/)));

  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 560, paddingLeft: 70, paddingRight: 70 }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", columnGap: st.size * 0.28, rowGap: 6 }}>
        {page.map((w, j) => {
          const isActive = j === active && st.highlight;
          const color = isActive ? YELLOW : emphasis.has(clean(w.text)) ? RED : "#FFFFFF";
          return (
            <span
              key={`${pageStart}-${j}`}
              style={{
                fontFamily: FONT,
                fontSize: st.size,
                lineHeight: 1.08,
                color,
                textTransform: st.upper ? "uppercase" : "none",
                WebkitTextStroke: `${Math.round(st.size / 11)}px #000`,
                paintOrder: "stroke fill",
                textShadow: "0 6px 0 rgba(0,0,0,0.55)",
                transform: isActive ? `scale(${0.92 + 0.12 * pop})` : undefined,
                display: "inline-block",
              }}
            >
              {w.text}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/** The hook's on-screen text, on a black box at the top, from frame one. */
const Title: React.FC<{ text: string; seconds: number }> = ({ text, seconds }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame >= seconds * fps) return null;
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: 220, paddingLeft: 80, paddingRight: 80 }}>
      <div
        style={{
          fontFamily: FONT,
          fontSize: 84,
          lineHeight: 1.12,
          color: "#fff",
          textTransform: "uppercase",
          textAlign: "center",
          background: "#000",
          padding: "14px 26px",
          borderRadius: 10,
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
};
