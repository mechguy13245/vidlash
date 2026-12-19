import "server-only";
import type { Observability } from "@mastra/observability";
import type { Span, SpanType } from "@mastra/core/observability";
import type { Lesson } from "../lessons/types";

type Task =
  | "lesson.generate"
  | "studio.script"
  | "studio.assets"
  | "studio.video"
  | "shorts.evaluate"
  | "connection.check";
type Phase = "write" | "prepare" | "narrate" | "animate" | "playback" | "evaluate";
type Outcome = "completed" | "failed" | "cancelled";
type Options = { seconds?: 30 | 60; revision?: boolean; caseId?: string };
type Result = { seconds?: number; scenes?: number; mode?: Lesson["mode"]; flags?: number };
type Root = Span<SpanType.GENERIC>;

const state = globalThis as typeof globalThis & { vidlashTelemetry?: Promise<Observability> };

async function registry() {
  const accessToken = process.env.MASTRA_PLATFORM_ACCESS_TOKEN;
  const projectId = process.env.MASTRA_PROJECT_ID;
  if (
    !accessToken ||
    accessToken.startsWith("msk-gateway-") ||
    !projectId ||
    !/^[0-9a-f-]{36}$/i.test(projectId)
  ) {
    throw Error("Missing Mastra Platform configuration");
  }
  return (state.vidlashTelemetry ??= import("@mastra/observability").then(
    ({ Observability, MastraPlatformExporter }) =>
      new Observability({
        configs: {
          default: {
            serviceName: "vidlash",
            // Never let an unrelated endpoint or Gateway credential redirect the exporter.
            exporters: [
              new MastraPlatformExporter({
                resolveFromEnv: false,
                accessToken,
                projectId,
                maxBatchWaitMs: 1200,
                maxRetries: 1,
              }),
            ],
          },
        },
      }),
  ));
}

// Keep the interface closed. No prompt, title, IDs, path, model response,
// credentials or raw exception can be supplied as a span attribute.
function session(obs: Observability, root: Root, type: SpanType.GENERIC) {
  let phase: Phase | undefined;
  let step: Root | undefined;
  let done = false;
  return {
    id: root.traceId,
    phase(next: Phase) {
      if (done || next === phase) return;
      try {
        step?.end();
        phase = next;
        step = root.createChildSpan({ type, name: "vidlash." + next });
      } catch {
        /* A telemetry outage cannot interrupt a render. */
      }
    },
    finish(status: Outcome, result: Result = {}) {
      if (done) return;
      done = true;
      try {
        const { seconds, scenes, flags, mode } = result;
        const source =
          mode && ["sample", "generated", "notes", "calculated", "reference"].includes(mode)
            ? mode
            : undefined;
        const output = { status, seconds, scenes, flags, mode: source };
        if (status === "failed") {
          step?.end({ output: { status } });
          // Never propagate the application exception or its stack.
          const error = new Error("Video task failed");
          error.stack = undefined;
          root.error({ error, endSpan: true, metadata: { status, phase } });
        } else {
          step?.end({ output: { status } });
          root.end({ output });
        }
      } catch {
        /* Logging is best effort. */
      }
    },
    async score(scorerId: "expected-response" | "diagram-coverage" | "caption-readability", score: number) {
      await obs.addScore({
        traceId: root.traceId,
        spanId: root.id,
        score: {
          scorerId,
          scorerVersion: "1",
          scoreSource: "automated",
          score,
        },
      });
    },
  };
}

export async function beginTrace(task: Task, options: Options = {}) {
  if (process.env.VIDLASH_TRACE_EXPORT !== "mastra") return;
  try {
    const [obs, { SpanType }] = await Promise.all([registry(), import("@mastra/core/observability")]);
    const type = SpanType.GENERIC;
    const { seconds, revision, caseId } = options;
    const root = obs.getDefaultInstance()?.startSpan({
      type,
      name: "vidlash." + task,
      metadata: {
        targetSeconds: seconds,
        revision,
        caseId: task === "shorts.evaluate" && caseId && /^[a-z0-9-]{1,36}$/.test(caseId) ? caseId : undefined,
      },
    });
    if (root) return session(obs, root, type);
  } catch {
    console.warn("[vidlash] Mastra tracing unavailable. Check the server configuration.");
  }
}

export function renderPhase(stage: string): Phase {
  if (stage === "Recording narration") return "narrate";
  if (stage.startsWith("Animating scene ")) return "animate";
  if (stage === "Checking playback") return "playback";
  if (stage === "Preparing illustrations" || stage === "Updating captions") return "prepare";
  return "write";
}

export async function closeTraces() {
  const obs = await state.vidlashTelemetry;
  if (obs) {
    await obs.flush();
    await obs.shutdown();
    delete state.vidlashTelemetry;
  }
}
