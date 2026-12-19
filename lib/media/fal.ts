import "server-only";

/**
 * fal.ai queue API: submit returns immediately, then the Inngest function
 * polls with durable sleeps, so no serverless function waits minutes on a render.
 * Images only: no lip-sync or avatar models (docs/build-plan.md §10).
 * Model ids are env-configurable; verify them against fal's catalogue before launch.
 */
export const hasFal = () => process.env.VIDLASH_OFFLINE !== "1" && process.env.VIDLASH_MEDIA_LIVE === "1" && Boolean(process.env.FAL_KEY);

export const FAL_MODELS = {
  image: () => process.env.FAL_IMAGE_MODEL || "fal-ai/nano-banana",
  imageWithReference: () => process.env.FAL_IMAGE_EDIT_MODEL || "fal-ai/nano-banana/edit",
};

export type FalJob = { model: string; requestId: string; statusUrl: string; responseUrl: string };

function headers() {
  if (!hasFal()) throw new Error("Remote images are disabled.");
  return { authorization: `Key ${process.env.FAL_KEY}`, "content-type": "application/json" };
}

export async function falSubmit(model: string, input: Record<string, unknown>): Promise<FalJob> {
  const res = await fetch(`https://queue.fal.run/${model}`, { method: "POST", headers: headers(), body: JSON.stringify(input) });
  if (!res.ok) throw new Error(`fal submit ${model} failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  const json = (await res.json()) as { request_id: string; status_url: string; response_url: string };
  return { model, requestId: json.request_id, statusUrl: json.status_url, responseUrl: json.response_url };
}

export async function falStatus(job: FalJob): Promise<"IN_QUEUE" | "IN_PROGRESS" | "COMPLETED" | string> {
  const res = await fetch(job.statusUrl, { headers: headers() });
  if (!res.ok) throw new Error(`fal status failed (${res.status})`);
  return ((await res.json()) as { status: string }).status;
}

export async function falResult<T>(job: FalJob): Promise<T> {
  const res = await fetch(job.responseUrl, { headers: headers() });
  if (!res.ok) throw new Error(`fal result failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as T;
}

export function imageInput(prompt: string, referenceImages: string[]) {
  return referenceImages.length
    ? { model: FAL_MODELS.imageWithReference(), input: { prompt, image_urls: referenceImages, aspect_ratio: "9:16", num_images: 1 } }
    : { model: FAL_MODELS.image(), input: { prompt, aspect_ratio: "9:16", num_images: 1 } };
}

export const imageUrlOf = (out: unknown) => (out as { images?: { url: string }[] }).images?.[0]?.url ?? null;
