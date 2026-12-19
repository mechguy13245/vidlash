import "server-only";
import path from "node:path";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import type { ExplainerProps } from "@/remotion/types";

/**
 * Final 9:16 render with Remotion (composition "Explainer" in remotion/).
 *
 * - On Vercel: the render runs in a Vercel Sandbox (@remotion/vercel), detached,
 *   so the Inngest job polls it with short steps instead of holding a function
 *   open. The sandbox uploads the MP4 to Vercel Blob (a private store, so only
 *   our server can read it); we copy it to Cloudinary and delete the Blob file.
 * - Locally (no Vercel credentials): @remotion/renderer renders on this machine.
 *
 * The bundle is built by `npm run remotion:bundle` (part of `npm run build`).
 */
export const COMPOSITION_ID = "Explainer";
export const BUNDLE_DIR = path.join(process.cwd(), "remotion-build");

/** Vercel Sandbox needs Vercel credentials (OIDC on Vercel) and a Blob store. */
export function sandboxAvailable() {
  if (process.env.VIDLASH_OFFLINE === "1" || process.env.VIDLASH_MEDIA_LIVE !== "1") return false;
  const vercelAuth = Boolean(process.env.VERCEL_OIDC_TOKEN || process.env.VERCEL || process.env.VERCEL_TOKEN);
  return vercelAuth && Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export type SandboxRender = { sandboxId: string; cmdId: string };

/** Starts a detached render in a new Vercel Sandbox and returns its handle. */
export async function startSandboxRender(props: ExplainerProps, blobPath: string): Promise<SandboxRender> {
  if (!sandboxAvailable()) throw new Error("Remote rendering is disabled.");
  const { addBundleToSandbox, createSandbox, renderMediaOnVercel } = await import("@remotion/vercel");
  // 4 vCPUs (the default). The sandbox lives 10 min to finish setup, then the
  // detached render extends it by up to 20 min.
  const sandbox = await createSandbox({ resources: { vcpus: 4 }, timeoutInMilliseconds: 10 * 60_000 });
  try {
    await addBundleToSandbox({ sandbox, bundleDir: BUNDLE_DIR });
    const { sandboxId, cmdId } = await renderMediaOnVercel({
      sandbox,
      compositionId: COMPOSITION_ID,
      inputProps: props,
      codec: "h264",
      detached: true,
      detachedSandboxTimeoutInMilliseconds: 20 * 60_000,
      // Remote images and audio can be slow to load.
      timeoutInMilliseconds: 60_000,
      vercelBlob: { blobToken: process.env.BLOB_READ_WRITE_TOKEN!, access: "private", blobPath },
      licenseKey: process.env.REMOTION_LICENSE_KEY || null,
    });
    return { sandboxId, cmdId };
  } catch (err) {
    await sandbox.stop().catch(() => {});
    throw err;
  }
}

export type SandboxProgress =
  | { state: "running"; progress: number }
  | { state: "done"; url: string }
  | { state: "error"; message: string };

export async function sandboxRenderProgress(handle: SandboxRender): Promise<SandboxProgress> {
  if (!sandboxAvailable()) throw new Error("Remote rendering is disabled.");
  const { getRenderProgress } = await import("@remotion/vercel");
  const p = await getRenderProgress(handle);
  if (p.stage === "done") return { state: "done", url: p.url };
  if (p.stage === "error") return { state: "error", message: p.message };
  if (p.stage === "expired") return { state: "error", message: "The render sandbox expired before the video finished" };
  return { state: "running", progress: "overallProgress" in p ? p.overallProgress : 0 };
}

/** Downloads a file from the private Blob store. */
export async function readPrivateBlob(url: string): Promise<Blob> {
  if (!sandboxAvailable()) throw new Error("Remote rendering is disabled.");
  const { get } = await import("@vercel/blob");
  const res = await get(url, { access: "private", token: process.env.BLOB_READ_WRITE_TOKEN });
  if (!res || !("stream" in res) || !res.stream) throw new Error("The rendered video is missing from Blob storage");
  return new Response(res.stream).blob().then((b) => new Blob([b], { type: "video/mp4" }));
}

/** Stops the sandbox and deletes the temporary Blob file. Never throws. */
export async function cleanupSandboxRender(handle: SandboxRender, blobUrl?: string) {
  if (!sandboxAvailable()) throw new Error("Remote rendering is disabled.");
  const { Sandbox } = await import("@vercel/sandbox");
  await Sandbox.get({ sandboxId: handle.sandboxId })
    .then((s) => s.stop())
    .catch(() => {});
  if (blobUrl) {
    const { del } = await import("@vercel/blob");
    await del(blobUrl, { token: process.env.BLOB_READ_WRITE_TOKEN }).catch(() => {});
  }
}

/** Renders on this machine (local dev). Returns the MP4 bytes. */
export async function renderLocally(props: ExplainerProps): Promise<Buffer> {
  const { renderMedia, selectComposition } = await import("@remotion/renderer");
  const dir = await mkdtemp(path.join(tmpdir(), "vidlash-render-"));
  const out = path.join(dir, "video.mp4");
  try {
    const composition = await selectComposition({ serveUrl: BUNDLE_DIR, id: COMPOSITION_ID, inputProps: props });
    await renderMedia({
      serveUrl: BUNDLE_DIR,
      composition,
      inputProps: props,
      codec: "h264",
      outputLocation: out,
      timeoutInMilliseconds: 60_000,
    });
    return await readFile(out);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
