import "server-only";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { LessonError } from "./author";

const types = new Map([
  ["video.mp4", "video/mp4"],
  ["poster.jpg", "image/jpeg"],
  ["transcript.txt", "text/plain; charset=utf-8"],
  ["captions.vtt", "text/vtt; charset=utf-8"],
]);

export async function serveFile(request: Request, directory: string, file: string, title: string) {
  const mime = types.get(file);
  if (!mime) throw new LessonError("File not found.", 404);
  const location = path.join(directory, file);
  const info = await stat(location).catch(() => null);
  if (!info?.isFile()) throw new LessonError("Video file no longer available.", 404);
  const size = info.size;
  const range = request.headers.get("range");
  const headers = new Headers({
    "Content-Type": mime,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-origin",
  });
  let start = 0,
    end = size - 1;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match?.[1]) {
      start = Number(match[1]);
      if (match[2]) end = Math.min(Number(match[2]), end);
    } else if (match?.[2]) start = Math.max(0, size - Number(match[2]));
    else start = size;
    if (start >= size || start > end) {
      headers.set("Content-Range", "bytes */" + size);
      return new Response(null, { status: 416, headers });
    }
    headers.set("Content-Range", "bytes " + start + "-" + end + "/" + size);
  }
  headers.set("Content-Length", String(end - start + 1));
  if (new URL(request.url).searchParams.get("download") === "1") {
    const slug =
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 72)
        .replace(/^-|-$/g, "") || "lesson";
    headers.set("Content-Disposition", 'attachment; filename="' + slug + path.extname(file) + '"');
  }
  const body =
    request.method === "HEAD"
      ? null
      : (Readable.toWeb(createReadStream(location, { start, end })) as ReadableStream<Uint8Array>);
  return new Response(body, { status: range ? 206 : 200, headers });
}
