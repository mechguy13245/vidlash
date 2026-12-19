import { z } from "zod";
import { prepareRun } from "@/lib/server/run-submission";
import type { ScriptRunInput } from "@/lib/inngest/functions";
import { getOwnerId } from "@/lib/server/auth";
import { fail, parseBody } from "@/lib/server/http";
import { BriefInput, CharacterInput, ProjectId, VoiceInput } from "@/lib/server/inputs";
import { store } from "@/lib/server/store";
import { COST } from "@/lib/billing/pricing";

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

  const submission = await prepareRun(request, userId, "script", body.data);
  if (submission instanceof Response) return submission;
  const project = await store.ensureProject({ id: projectId, userId, brief, character, voice });
  if (!project) return fail(404, "Project not found.");
  const input: ScriptRunInput = { brief, character, voice, hookChoice };
  return submission.submit({
    input,
    cost: COST.script,
    reason: `Script: ${brief.topic.slice(0, 80)}`,
    beforeDispatch: () => store.updateProject(projectId, { brief, character, voice }),
  });
}
