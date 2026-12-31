import "server-only";
import { hasGenerationCapacity } from "../inngest/capacity";
import { lessonIssues } from "../lessons/messages";
import { isMockAI } from "../ai/claude";
import { hasFal } from "../media/fal";
import { hasElevenLabs } from "../media/tts";
import { sandboxAvailable } from "../media/render";
import { hostedWriterAvailable, lessonWriterAllowedFor } from "../lessons/hosted-writer";
import { lessonServicesConfigured } from "../lessons/service";
import { teachingStudioEnabled } from "./teaching-studio";
import { PRESETS } from "../canvas/presets";
import { voiceFor } from "../canvas/assets";
import type { Character, Voice } from "../canvas/types";
import { createHash } from "node:crypto";
import type { AssetsRunOutput } from "@/lib/inngest/functions";
import { chargeRun, refundRun } from "./credits";
import { dispatchRun } from "./dispatch";
import { BILLING_INTERRUPTED, DISPATCH_FAILED, SUBMITTING } from "./dispatch-recovery";
import { fail, inngestUnavailable, json } from "./http";
import { store, usingMemoryStore, type RunKind } from "./store";

function digest(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

/** A name-based UUIDv8 lets Postgres enforce one claim without a separate key table. */
function scopedId(userId: string, projectId: string, kind: RunKind, key: string) {
  const h = digest([userId, projectId, kind, key]);
  return [h.slice(0, 8), h.slice(8, 12), "8" + h.slice(13, 16), "8" + h.slice(17, 20), h.slice(20, 32)].join(
    "-",
  );
}

type Job = {
  input: object;
  cost: number;
  reason: string;
  counts?: { voices: number; images: number };
  reused?: AssetsRunOutput;
  beforeDispatch?: () => Promise<void>;
};

/** Resolve retries before validating mutable state such as the project's latest assets. */
export async function prepareRun(
  request: Request,
  userId: string,
  kind: RunKind,
  body: { projectId: string },
) {
  const key = request.headers.get("Idempotency-Key");
  if (key !== null && !/^[!-~]{1,128}$/.test(key)) return fail(400, "Invalid Idempotency-Key.");
  const { projectId } = body;
  const id = key ? scopedId(userId, projectId, kind, key) : crypto.randomUUID();
  // The Zod schemas strip unknown fields and return a stable field order.
  const requestHash = digest(body);
  const replay = async () => {
    const run = await store.getRun(id);
    if (!run) return null;
    const previous = run.input as { requestHash?: string; counts?: Job["counts"] };
    if (
      run.userId !== userId ||
      run.projectId !== projectId ||
      run.kind !== kind ||
      previous.requestHash !== requestHash
    ) {
      return json(
        {
          code: "idempotency_conflict",
          error: "This request key already belongs to a different submission.",
        },
        409,
      );
    }
    if (run.status === "failed" && run.error === "Not enough credits") {
      return json(
        { error: run.error, code: "insufficient_credits", balance: await store.balance(userId) },
        402,
      );
    }
    if (run.status === "failed" && run.error === BILLING_INTERRUPTED) {
      await refundRun(id, "billing interrupted");
      return json({ error: "Credits unavailable. Please retry.", code: "not_dispatched" }, 503);
    }
    if (run.status === "failed" && run.error === DISPATCH_FAILED) {
      await refundRun(id, "job runner unavailable");
      return json({ error: "Studio is unavailable. Try again shortly.", code: "not_dispatched" }, 503);
    }
    return json({ runId: id, charged: 0, replayed: true, ...previous.counts }, 202);
  };
  if (key) {
    const existing = await replay();
    if (existing) return existing;
  }
  // Fixtures are for explicit CLI diagnostics. An incomplete connected
  // setup must fail before a credit is spent or a provider is contacted.
  if (process.env.VIDLASH_OFFLINE !== "1") {
    if (usingMemoryStore()) return fail(503, "Billing is unavailable. Try again later.");
    if (teachingStudioEnabled()) {
      if (!lessonServicesConfigured() || (kind === "script" && (!hostedWriterAvailable() || !lessonWriterAllowedFor(userId))))
        return fail(503, "Studio is unavailable. Try again shortly.");
      const options = body as typeof body & { character?: Character; voice?: Voice; hookChoice?: string };
      if (options.character?.kind === "custom")
        return fail(400, "Remove the portrait to use illustrations.");
      const selectedPreset = options.character?.kind === "preset" ? options.character.presetId : null;
      if (selectedPreset && !PRESETS.some(preset => preset.id === selectedPreset))
        return fail(400, "Choose the teaching style.");
      if (options.hookChoice && options.hookChoice !== "auto")
        return fail(400, "Teaching Studio writes one script at a time.");
      if (options.voice && options.character) {
        const selected = voiceFor(options.character);
        if (options.voice.voiceId !== selected.voiceId || options.voice.speed !== 1 || options.voice.emotion !== selected.emotion)
          return fail(400, "Teaching Studio chooses a voice for each lesson.");
      }
    } else {
      const storage =
        process.env.CLOUDINARY_API_SECRET &&
        process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY;
      if (isMockAI() || !process.env.ANTHROPIC_API_KEY || !hasFal() || !hasElevenLabs() || !storage || !sandboxAvailable()) {
        return fail(
          503,
          "This studio is not connected to all generation services. Open the quick video creator to continue.",
        );
      }
    }
  }
  return {
    replay,
    async submit({ input, cost, reason, counts, reused, beforeDispatch }: Job) {
      if (!reused && !(await hasGenerationCapacity())) {
        return (await replay()) ?? json({ error: lessonIssues.capacity, code: "not_dispatched" }, 503);
      }
      // The lookup above is only a fast path. A unique insert decides who dispatches.
      const run = await store.createRun({
        id,
        userId,
        projectId,
        kind,
        stage: SUBMITTING,
        input: { ...input, requestHash, counts, ...(teachingStudioEnabled() ? { studioEngine: "teaching" } : {}) },
      });
      if (!run) return (await replay()) ?? fail(409, "Please retry this request.");
      if (reused) {
        await store.updateRun(id, { status: "done", stage: "done", progress: 100, output: reused });
        return json({ runId: id, charged: 0, unchanged: true, scenes: reused.scenes });
      }
      let charge;
      try {
        charge = await chargeRun(userId, id, cost, reason);
      } catch {
        // The database may have accepted the spend even if the reply was lost.
        // No work was dispatched. Resolve the debit before permitting a retry.
        await store.updateRun(id, { status: "failed", error: BILLING_INTERRUPTED });
        await refundRun(id, "billing interrupted");
        return json({ error: "Credits unavailable. Please retry.", code: "not_dispatched" }, 503);
      }
      if (!charge.ok) {
        await store.updateRun(id, { status: "failed", error: "Not enough credits" });
        return json(
          {
            error: `This needs ${cost} credits and you have ${charge.balance}.`,
            code: "insufficient_credits",
            needed: cost,
            balance: charge.balance,
          },
          402,
        );
      }
      try {
        await beforeDispatch?.();
        await dispatchRun(id, userId, kind);
      } catch (error) {
        // Persist failure first. A retry or sweep can finish an interrupted refund.
        if (await store.updateRun(id, { status: "failed", error: DISPATCH_FAILED }, SUBMITTING)) {
          await refundRun(id, "job runner unavailable");
          return inngestUnavailable(error);
        }
        // An acknowledged worker may have already advanced the run.
        const current = await store.getRun(id);
        if (!current || current.status === "queued") throw error;
      }
      // A fast worker may have advanced the stage before the send returned.
      await store.updateRun(id, { stage: "queued" }, SUBMITTING);
      return json({ runId: id, charged: cost, balance: charge.balance, ...counts }, 202);
    },
  };
}
