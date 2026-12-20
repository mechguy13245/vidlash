import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { sceneArt } from "@/lib/lessons/art";
import { sampleLesson } from "@/lib/lessons/samples";
import { PAPER, SHARE_IMAGE_SIZE } from "./site";

const ink = "#241e1c";
const red = "#c31f39";
const muted = "#6b645f";
const navy = "#10223b";

// Satori reads TTF, OTF and WOFF (not WOFF2). These ship with the app's own font
// packages. Keep each path a literal so file tracing includes exactly these files.
const fonts = () => Promise.all([
  readFile(join(process.cwd(), "node_modules/@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff")),
  readFile(join(process.cwd(), "node_modules/geist/dist/fonts/geist-sans/Geist-SemiBold.ttf")),
  readFile(join(process.cwd(), "node_modules/geist/dist/fonts/geist-sans/Geist-Bold.ttf")),
]);

// The phone shows the first frame of the free rainbow example, laid out like
// the rendered video: heading band, the scene's illustration, then captions.
const PHONE = { width: 290, height: 516 };
const HEADING_BAND = Math.round((PHONE.width * 316) / 1080);

async function exampleArt() {
  const art = await sceneArt(sampleLesson(0, 30), 0);
  const png = await sharp(art).resize(PHONE.width * 2).png({ palette: true }).toBuffer();
  return "data:image/png;base64," + png.toString("base64");
}

function Star({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="-24 -24 48 48">
      {[0, 45, 90, 135].map((angle) => (
        <rect key={angle} x="-2.2" y="-22" width="4.4" height="44" rx="2.2" fill={red} transform={`rotate(${angle})`} />
      ))}
    </svg>
  );
}

/** The 1200 × 630 card used by app/opengraph-image.tsx and app/twitter-image.tsx. */
export async function shareImage() {
  const [[display, semibold, bold], art] = await Promise.all([fonts(), exampleArt()]);
  const caption = ["To", "spot", "a", "rainbow,", "look", "toward"];

  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: PAPER, color: ink, position: "relative" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 0 64px 72px", width: 760 }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <div style={{ fontFamily: "Archivo Black", fontSize: 44, letterSpacing: -3, transform: "skewX(-5deg)" }}>VIDLASH</div>
            <div style={{ display: "flex", marginLeft: 8 }}><Star size={40} /></div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", flexDirection: "column", fontFamily: "Archivo Black", fontSize: 66, lineHeight: 1.04, letterSpacing: -2.6 }}>
              <div>Turn a question</div>
              <div>into a vertical</div>
              <div style={{ display: "flex", position: "relative" }}>
                explainer video.
                <svg width="560" height="22" viewBox="0 0 220 15" preserveAspectRatio="none"
                  style={{ position: "absolute", left: 0, bottom: -21, transform: "rotate(-1.5deg)" }}>
                  <path d="M2 12Q69 -2 217 6Q136 4 13 14Z" fill={red} />
                </svg>
              </div>
            </div>
            <div style={{ marginTop: 40, fontFamily: "Geist", fontWeight: 600, fontSize: 27, lineHeight: 1.35, color: muted, maxWidth: 640 }}>
              Narration, captions and labeled diagrams, ready for Shorts, Reels and TikTok.
            </div>
          </div>
        </div>
        <div
          style={{
            position: "absolute", right: 84, top: (SHARE_IMAGE_SIZE.height - PHONE.height) / 2,
            display: "flex", flexDirection: "column", width: PHONE.width, height: PHONE.height,
            background: navy, borderRadius: 26, overflow: "hidden", boxShadow: "0 18px 44px rgba(34, 25, 3, 0.2)",
          }}
        >
          <div style={{ display: "flex", height: HEADING_BAND, alignItems: "center", justifyContent: "center", paddingTop: 10, fontFamily: "Geist", fontWeight: 700, fontSize: 23, color: "#fff5dd" }}>
            Find the sun
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain img elements. */}
          <img src={art} width={PHONE.width} height={PHONE.width} alt="" />
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", padding: "20px 34px 0", columnGap: 7, rowGap: 2, fontFamily: "Archivo Black", fontSize: 18, lineHeight: 1.25, color: "white", textTransform: "uppercase", textShadow: "0 2px 0 #070b14" }}>
            {caption.map((word, index) => (
              <span key={word} style={{ color: index ? "white" : "#ceff58" }}>{word}</span>
            ))}
          </div>
        </div>
      </div>
    ),
    {
      ...SHARE_IMAGE_SIZE,
      fonts: [
        { name: "Archivo Black", data: display, weight: 400, style: "normal" },
        { name: "Geist", data: semibold, weight: 600, style: "normal" },
        { name: "Geist", data: bold, weight: 700, style: "normal" },
      ],
    },
  );
}
