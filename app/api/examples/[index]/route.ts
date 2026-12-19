import { sampleLesson } from "@/lib/lessons/samples";
import { sceneArt } from "@/lib/lessons/art";
import sharp from "sharp";

export async function GET(_request: Request, { params }: { params: Promise<{ index: string }> }) {
  const { index } = await params;
  if (!/^[0-3]$/.test(index)) return new Response(null, { status: 404 });
  const art = await sceneArt(sampleLesson(Number(index), 30), 0);
  const png = await sharp(art).resize(600).png({ palette: true }).toBuffer();
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600" },
  });
}
