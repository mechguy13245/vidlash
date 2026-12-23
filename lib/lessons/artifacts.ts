import "server-only";
import * as blob from "@vercel/blob";
import { createReadStream, createWriteStream } from "node:fs";
import { lstat, mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { LessonError } from "./author";
import {
  type ArtifactManifest, lessonArtifactPrefix, validateArtifactManifest,
  REQUIRED_LESSON_ARTIFACTS, MAX_VOICE_FILES, LESSON_WORD_TIMING_FILE,
} from "./connected-types";

export type ArtifactBlobStore = Pick<typeof blob, "get" | "head" | "put" | "list" | "del">;

/** The caller must first obtain this manifest through an owned database record. */
export function approvedArtifactManifest(value: ArtifactManifest) {
  const first = Object.values(value ?? {})[0]?.pathname;
  const attempt = typeof first === "string" ? /^vidlash\/lessons\/([^/]+)\//.exec(first)?.[1] : undefined;
  if (!attempt) throw new Error("Invalid lesson artifacts.");
  return validateArtifactManifest(attempt, value);
}

const mime = (value: string) => value.split(";")[0].trim().toLowerCase();
const unavailable = () => new LessonError("Video storage is unavailable. Try again shortly.", 503);
const missing = () => new LessonError("Video file no longer available.", 404);

/** A short/oversized upstream stream must fail before an export can debit credits. */
function checkedStream(stream: ReadableStream<Uint8Array>, expected: number) {
  let size = 0;
  return stream.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      size += chunk.byteLength;
      if (size > expected) throw unavailable();
      controller.enqueue(chunk);
    },
    flush() { if (size !== expected) throw unavailable(); },
  }));
}

function byteRange(value: string, size: number): { start: number; end: number } | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!match || (!match[1] && !match[2])) return null;
  const first = Number(match[1]), last = Number(match[2]);
  if ((match[1] && !Number.isSafeInteger(first)) || (match[2] && !Number.isSafeInteger(last))) return null;
  const start = match[1] ? first : Math.max(0, size - last);
  const end = match[1] && match[2] ? Math.min(last, size - 1) : size - 1;
  return start < size && start <= end ? { start, end } : null;
}

export function createArtifactService(storage: ArtifactBlobStore) {
  async function readLessonArtifact(request: Request | null, value: ArtifactManifest, file: string, title = "lesson") {
    const manifest = approvedArtifactManifest(value);
    // Playback can never select a master, transcript or cached recording.
    const selected = request
      ? file === "video.mp4" ? "preview.mp4" : file === "poster.jpg" ? file : null
      : ["video.mp4", "captions.vtt", "transcript.txt"].includes(file) ? file : null;
    if (!selected) throw new LessonError("File not found.", 404);
    const artifact = manifest[selected];
    const headers = new Headers({
      "Content-Type": artifact.contentType + (artifact.contentType.startsWith("text/") ? "; charset=utf-8" : ""),
      "Cache-Control": "private, no-store",
      "Accept-Ranges": request ? "bytes" : "none",
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
    });
    const rangeHeader = request?.headers.get("range");
    const range = rangeHeader ? byteRange(rangeHeader, artifact.size) : undefined;
    if (rangeHeader && !range) {
      headers.set("Content-Range", "bytes */" + artifact.size);
      return new Response(null, { status: 416, headers });
    }
    const expected = range ? range.end - range.start + 1 : artifact.size;
    headers.set("Content-Length", String(expected));
    if (range) headers.set("Content-Range", `bytes ${range.start}-${range.end}/${artifact.size}`);
    if (!request) {
      const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 72).replace(/^-|-$/g, "") || "lesson";
      headers.set("Content-Disposition", `attachment; filename="${slug}${path.extname(selected)}"`);
    }
    const signal = request
      ? AbortSignal.any([request.signal, AbortSignal.timeout(90_000)])
      : AbortSignal.timeout(90_000);
    try {
      if (request?.method === "HEAD") {
        const info = await storage.head(artifact.pathname, { abortSignal: signal });
        if (info.pathname !== artifact.pathname || info.size !== artifact.size || mime(info.contentType) !== artifact.contentType)
          throw unavailable();
        return new Response(null, { status: range ? 206 : 200, headers });
      }
      const result = await storage.get(artifact.pathname, {
        access: "private", useCache: false, abortSignal: signal,
        headers: { "Accept-Encoding": "identity", ...(range && { Range: `bytes=${range.start}-${range.end}` }) },
      });
      if (!result) throw missing();
      if (result.statusCode !== 200 || !result.stream) throw unavailable();
      // Blob SDK 2.9 normalizes a successful upstream 206 to statusCode 200.
      // The actual Content-Range and byte count must agree with our request.
      const contentRange = result.headers.get("content-range");
      if (result.blob.pathname !== artifact.pathname || result.blob.size !== expected ||
        mime(result.blob.contentType) !== artifact.contentType ||
        (range ? contentRange !== headers.get("Content-Range") : contentRange !== null)) {
        await result.stream.cancel();
        throw unavailable();
      }
      return new Response(checkedStream(result.stream, expected), { status: range ? 206 : 200, headers });
    } catch (error) {
      if (error instanceof LessonError) throw error;
      if (error instanceof blob.BlobNotFoundError) throw missing();
      throw unavailable();
    }
  }

  /** Hydrate only the owned parent's immutable soundtrack, captions and WAV cache. */
  async function hydrateLessonArtifacts(value: ArtifactManifest, directory: string) {
    const manifest = approvedArtifactManifest(value);
    if (!path.isAbsolute(directory)) throw new Error("Invalid artifact directory.");
    await mkdir(path.join(directory, ".voice"), { recursive: true, mode: 0o700 });
    for (const [name, artifact] of Object.entries(manifest)) {
      if (name !== "video.mp4" && name !== "captions.vtt" && name !== LESSON_WORD_TIMING_FILE &&
        !name.startsWith(".voice/")) continue;
      const result = await storage.get(artifact.pathname, {
        access: "private", useCache: false, abortSignal: AbortSignal.timeout(90_000),
        // Blob may stream Brotli-compressed JSON without Content-Length. The
        // manifest and streamed byte check describe the original file.
        headers: { "Accept-Encoding": "identity" },
      });
      if (!result || result.statusCode !== 200 || !result.stream) throw missing();
      if (result.blob.pathname !== artifact.pathname || result.blob.size !== artifact.size ||
        mime(result.blob.contentType) !== artifact.contentType || result.headers.get("content-range")) {
        await result.stream.cancel();
        throw unavailable();
      }
      await pipeline(
        Readable.fromWeb(checkedStream(result.stream, artifact.size) as import("node:stream/web").ReadableStream<Uint8Array>),
        createWriteStream(path.join(directory, name), { flags: "wx", mode: 0o600 }),
      );
    }
  }

  /** Called only after the worker's playback/content checks. Never overwrites an attempt. */
  async function uploadLessonArtifacts(attemptId: string, directory: string) {
    const prefix = lessonArtifactPrefix(attemptId);
    if (!path.isAbsolute(directory)) throw new Error("Invalid artifact directory.");
    const voicesPath = path.join(directory, ".voice");
    const voiceInfo = await lstat(voicesPath);
    if (!voiceInfo.isDirectory() || voiceInfo.isSymbolicLink()) throw new Error("Invalid voice cache.");
    const voices = await readdir(voicesPath);
    if (voices.length > MAX_VOICE_FILES || voices.some(name => !/^[0-9a-f]{64}\.wav$/.test(name)))
      throw new Error("Invalid voice cache.");
    const names = [...Object.keys(REQUIRED_LESSON_ARTIFACTS), ...voices.map(name => ".voice/" + name)];
    const timing = await lstat(path.join(directory, LESSON_WORD_TIMING_FILE)).catch(error => {
      if (error.code !== "ENOENT") throw error;
      return undefined;
    });
    if (timing) names.push(LESSON_WORD_TIMING_FILE);
    const draft: ArtifactManifest = {};
    for (const name of names) {
      const info = await lstat(path.join(directory, name));
      if (!info.isFile() || info.isSymbolicLink()) throw new Error("Invalid lesson artifact.");
      draft[name] = {
        pathname: prefix + name, size: info.size,
        contentType: name.startsWith(".voice/") ? "audio/wav"
          : name === LESSON_WORD_TIMING_FILE ? "application/json"
            : REQUIRED_LESSON_ARTIFACTS[name as keyof typeof REQUIRED_LESSON_ARTIFACTS],
      };
    }
    const manifest = validateArtifactManifest(attemptId, draft);
    for (const [name, artifact] of Object.entries(manifest)) {
      const result = await storage.put(artifact.pathname, createReadStream(path.join(directory, name)), {
        access: "private", addRandomSuffix: false, allowOverwrite: false,
        contentType: artifact.contentType, cacheControlMaxAge: 60,
        multipart: artifact.size > 8 * 1024 * 1024, abortSignal: AbortSignal.timeout(180_000),
      });
      if (result.pathname !== artifact.pathname || mime(result.contentType) !== artifact.contentType)
        throw new Error("Could not verify private artifact upload.");
      const info = await storage.head(artifact.pathname, { abortSignal: AbortSignal.timeout(30_000) });
      if (info.pathname !== artifact.pathname || info.size !== artifact.size || mime(info.contentType) !== artifact.contentType)
        throw new Error("Could not verify private artifact upload.");
    }
    return manifest;
  }

  /** The worker must be stopped before deletion, including unpublished partial uploads. */
  async function deleteLessonArtifacts(attemptId: string) {
    const prefix = lessonArtifactPrefix(attemptId);
    const signal = AbortSignal.timeout(45_000);
    // Repeat the first page so deleting objects cannot invalidate a cursor.
    for (let page = 0; page < 16; page++) {
      const result = await storage.list({ prefix, limit: 100, abortSignal: signal });
      if (!result.blobs.length) {
        if (result.hasMore) throw new Error("Incomplete artifact cleanup listing.");
        return;
      }
      if (result.blobs.some(item => !item.pathname.startsWith(prefix) || item.pathname === prefix))
        throw new Error("Unsafe artifact cleanup target.");
      await storage.del(result.blobs.map(item => item.pathname), { abortSignal: signal });
    }
    throw new Error("Artifact cleanup must be retried.");
  }
  return { readLessonArtifact, hydrateLessonArtifacts, uploadLessonArtifacts, deleteLessonArtifacts };
}

export const { readLessonArtifact, hydrateLessonArtifacts, uploadLessonArtifacts, deleteLessonArtifacts } = createArtifactService(blob);
