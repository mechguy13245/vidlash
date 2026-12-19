import "server-only";
import { mkdtemp, open, rm, unlink, type FileHandle } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

export const EXPORT_MEMORY_BYTES = 512 * 1024;
export const MAX_EXPORT_BYTES = 256 * 1024 * 1024;
export const EXPORT_CHUNK_BYTES = 64 * 1024;

export class ExportValidationError extends Error {
  constructor() { super("The download was incomplete. No credits were used."); }
}
export class ExportCancelledError extends Error {
  constructor() { super("Export cancelled."); }
}

export type PreparedExport = {
  byteLength: number;
  storage: "memory" | "temporary";
  body: ReadableStream<Uint8Array>;
  dispose(): Promise<void>;
};
type Options = {
  signal: AbortSignal;
  memoryBytes?: number;
  maxBytes?: number;
  /** Internal test/server setting; never derived from a request. */
  temporaryRoot?: string;
};

/** Validate the entire owned source before a debit, retaining only a small buffer. */
export async function prepareExportBody(media: Response, options: Options): Promise<PreparedExport> {
  const memoryBytes = options.memoryBytes ?? EXPORT_MEMORY_BYTES;
  const maxBytes = options.maxBytes ?? MAX_EXPORT_BYTES;
  if (!Number.isSafeInteger(memoryBytes) || memoryBytes < 1 || !Number.isSafeInteger(maxBytes) ||
    maxBytes < memoryBytes || maxBytes > MAX_EXPORT_BYTES) throw new Error("Invalid export limits.");
  // Leave time for cleanup before the route's 300-second execution limit.
  const signal = AbortSignal.any([options.signal, AbortSignal.timeout(240_000)]);
  const reader = media.body?.getReader();
  let file: FileHandle | undefined;
  let directory: string | undefined;
  let memory: Buffer | undefined;
  let size = 0;
  let disposed = false;
  let finished = false;
  let controller: ReadableStreamDefaultController<Uint8Array> | undefined;
  let disposal: Promise<void> | undefined;

  function dispose() {
    if (!disposal) {
      disposed = true;
      signal.removeEventListener("abort", abort);
      memory = undefined;
      disposal = (async () => {
        try { await file?.close(); }
        finally {
          file = undefined;
          if (directory) await rm(directory, { recursive: true, force: true });
          directory = undefined;
        }
      })();
    }
    return disposal;
  }
  function abort() {
    if (controller) {
      if (!finished) { finished = true; controller.error(new ExportCancelledError()); }
      void dispose().catch(() => {});
    } else {
      // cancel() settles an outstanding read even if the provider has stalled.
      void reader?.cancel(new ExportCancelledError()).catch(() => {});
    }
  }
  const checkCancelled = () => { if (signal.aborted) throw new ExportCancelledError(); };
  signal.addEventListener("abort", abort, { once: true });

  async function write(bytes: Uint8Array) {
    for (let offset = 0; offset < bytes.byteLength;) {
      checkCancelled();
      const { bytesWritten } = await file!.write(bytes, offset, Math.min(EXPORT_CHUNK_BYTES, bytes.byteLength - offset));
      if (!bytesWritten) throw new ExportValidationError();
      offset += bytesWritten;
    }
  }
  try {
    checkCancelled();
    const length = media.headers.get("Content-Length");
    const expected = length === null ? undefined : /^\d+$/.test(length) ? Number(length) : NaN;
    if (media.status !== 200 || !reader || (expected !== undefined &&
      (!Number.isSafeInteger(expected) || expected <= 0 || expected > maxBytes))) throw new ExportValidationError();
    for (;;) {
      const { value, done } = await reader.read();
      checkCancelled();
      if (done) break;
      if (!value.byteLength) continue;
      size += value.byteLength;
      if (size > maxBytes || (expected !== undefined && size > expected)) throw new ExportValidationError();
      if (!file && size <= memoryBytes) {
        // One allocation also bounds metadata when a source sends tiny chunks.
        memory ??= Buffer.allocUnsafe(memoryBytes);
        memory.set(value, size - value.byteLength);
        continue;
      }
      if (!file) {
        directory = await mkdtemp(path.join(options.temporaryRoot ?? tmpdir(), "vidlash-export-"));
        const filename = path.join(directory, "media");
        file = await open(filename, "wx+", 0o600);
        // POSIX keeps the private file alive only through our descriptor. Even
        // abrupt process termination then leaves no named user-media file.
        if (process.platform !== "win32") {
          await unlink(filename);
          await rm(directory, { recursive: true, force: true });
          directory = undefined;
        }
        if (memory) await write(memory.subarray(0, size - value.byteLength));
        memory = undefined;
      }
      await write(value);
    }
    if (!size || (expected !== undefined && size !== expected) || (file && (await file.stat()).size !== size))
      throw new ExportValidationError();
    checkCancelled();
    reader.releaseLock();

    let offset = 0;
    const storage = file ? "temporary" : "memory";
    const body = new ReadableStream<Uint8Array>({
      start(value) { controller = value; },
      async pull(target) {
        try {
          checkCancelled();
          if (disposed) throw new ExportCancelledError();
          let bytes: Uint8Array;
          if (file) {
            const buffer = Buffer.allocUnsafe(Math.min(EXPORT_CHUNK_BYTES, size - offset));
            const { bytesRead } = await file.read(buffer, 0, buffer.length, offset);
            if (bytesRead !== buffer.length) throw new Error("The prepared export could not be read.");
            bytes = buffer;
          } else {
            bytes = memory!.subarray(offset, Math.min(size, offset + EXPORT_CHUNK_BYTES));
          }
          if (finished || disposed) return;
          offset += bytes.byteLength;
          target.enqueue(bytes);
          if (offset === size) {
            await dispose();
            if (!finished) { finished = true; target.close(); }
          }
        } catch (error) {
          if (!finished) { finished = true; target.error(error); }
          await dispose();
        }
      },
      async cancel() { finished = true; await dispose(); },
    }, { highWaterMark: 0 });
    return { byteLength: size, storage, body, dispose };
  } catch (error) {
    void reader?.cancel(error).catch(() => {});
    await dispose();
    throw error;
  }
}
