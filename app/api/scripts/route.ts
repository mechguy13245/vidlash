import { z } from "zod";
import { inngest, EVENTS } from "@/lib/inngest/client";
import type { ScriptRunInput } from "@/lib/inngest/functions";
import { getOwnerId } from "@/lib/server/auth";
import { fail, inngestUnavailable, json, parseBody } from "@/lib/server/http";
import { BriefInput, CharacterInput, ProjectId, VoiceInput } from "@/lib/server/inputs";
import { store } from "@/lib/server/store";

const Body = z.object({
  projectId: ProjectId,
  brief: BriefInput,
  character: CharacterInput,
  voice: VoiceInput,
  hookChoice: z.enum(["auto", "user"]).default("auto"),
});

/** Starts the script pipeline for a project. Poll GET /api/runs/:runId for progress. */
export async function POST(request: Request) {
  const userId = await getOwnerId();
  if (!userId) return fail(401, "Sign in to generate scripts.");
  const body = await parseBody(request, Body);
  if (body.error) return body.error;
  const { projectId, brief, character, voice, hookChoice } = body.data;
  if (character.kind === "custom" && !character.consent) return fail(400, "Confirm you have the rights to the character image.");

  const project = await store.upsertProject({ id: projectId, userId, brief, character, voice });
  if (!project) return fail(404, "Project not found.");
  const input: ScriptRunInput = { brief, character, voice, hookChoice };
  const run = await store.createRun({ id: crypto.randomUUID(), userId, projectId, kind: "script", input, stage: "queued" });
  try {
    await inngest.send({ name: EVENTS.scriptRequested, data: { runId: run.id, userId } });
  } catch (error) {
    await store.updateRun(run.id, { status: "failed", error: "Job runner unavailable" });
    return inngestUnavailable(error);
  }
  return json({ runId: run.id }, 202);
}
