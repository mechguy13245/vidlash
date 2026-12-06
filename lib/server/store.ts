import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { isDatabaseConfigured } from "@/lib/db/connection";

/**
 * Persistence for projects, pipeline runs and LLM usage. Uses Supabase
 * Postgres when DATABASE_URL is configured; otherwise an in-process store so
 * local development works before the database password is set (data is lost
 * on restart, and it only works while Next.js and the Inngest handler share
 * one process, which is the case under `next dev`).
 */

export type RunKind = "script" | "video";
export type RunStatus = "queued" | "running" | "awaiting_input" | "done" | "failed";

export type ProjectRecord = {
  id: string;
  userId: string;
  title: string;
  brief: unknown;
  character: unknown;
  voice: unknown;
  factSheet: unknown;
  angles: unknown;
  hooks: unknown;
  chosenHookId: string | null;
  script: unknown;
  storyboard: unknown;
  createdAt: string;
  updatedAt: string;
};

export type RunRecord = {
  id: string;
  userId: string;
  projectId: string;
  kind: RunKind;
  sceneId: string | null;
  status: RunStatus;
  stage: string | null;
  progress: number;
  input: unknown;
  output: unknown;
  error: string | null;
  costUsd: number;
  createdAt: string;
  updatedAt: string;
};

export type LlmCallRecord = {
  runId: string | null;
  userId: string | null;
  stage: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  webSearches: number;
  costUsd: number;
};

type ProjectInsert = Pick<ProjectRecord, "id" | "userId" | "brief" | "character" | "voice"> & { title?: string };
type ProjectPatch = Partial<Omit<ProjectRecord, "id" | "userId" | "createdAt" | "updatedAt">>;
type RunInsert = Pick<RunRecord, "id" | "userId" | "projectId" | "kind"> & Partial<Pick<RunRecord, "sceneId" | "input" | "stage">>;
type RunPatch = Partial<Pick<RunRecord, "status" | "stage" | "progress" | "output" | "error">>;

export interface Store {
  /** Creates the project, or updates its inputs if it exists and belongs to the user. Returns null if owned by someone else. */
  upsertProject(p: ProjectInsert): Promise<ProjectRecord | null>;
  getProject(id: string): Promise<ProjectRecord | null>;
  updateProject(id: string, patch: ProjectPatch): Promise<void>;
  createRun(r: RunInsert): Promise<RunRecord>;
  getRun(id: string): Promise<RunRecord | null>;
  updateRun(id: string, patch: RunPatch): Promise<void>;
  logLlmCall(c: LlmCallRecord): Promise<void>;
}

const now = () => new Date().toISOString();

class MemoryStore implements Store {
  projects = new Map<string, ProjectRecord>();
  runs = new Map<string, RunRecord>();
  calls: LlmCallRecord[] = [];

  async upsertProject(p: ProjectInsert) {
    const existing = this.projects.get(p.id);
    if (existing && existing.userId !== p.userId) return null;
    const record: ProjectRecord = existing
      ? { ...existing, brief: p.brief, character: p.character, voice: p.voice, title: p.title ?? existing.title, updatedAt: now() }
      : {
          id: p.id,
          userId: p.userId,
          title: p.title ?? "Untitled explainer",
          brief: p.brief,
          character: p.character,
          voice: p.voice,
          factSheet: null,
          angles: null,
          hooks: null,
          chosenHookId: null,
          script: null,
          storyboard: null,
          createdAt: now(),
          updatedAt: now(),
        };
    this.projects.set(p.id, record);
    return structuredClone(record);
  }
  async getProject(id: string) {
    const p = this.projects.get(id);
    return p ? structuredClone(p) : null;
  }
  async updateProject(id: string, patch: ProjectPatch) {
    const p = this.projects.get(id);
    if (p) this.projects.set(id, { ...p, ...structuredClone(patch), updatedAt: now() });
  }
  async createRun(r: RunInsert) {
    const run: RunRecord = {
      sceneId: null,
      input: null,
      stage: null,
      ...r,
      status: "queued",
      progress: 0,
      output: null,
      error: null,
      costUsd: 0,
      createdAt: now(),
      updatedAt: now(),
    };
    this.runs.set(run.id, run);
    return structuredClone(run);
  }
  async getRun(id: string) {
    const r = this.runs.get(id);
    return r ? structuredClone(r) : null;
  }
  async updateRun(id: string, patch: RunPatch) {
    const r = this.runs.get(id);
    if (r) this.runs.set(id, { ...r, ...structuredClone(patch), updatedAt: now() });
  }
  async logLlmCall(c: LlmCallRecord) {
    this.calls.push(c);
    const r = c.runId ? this.runs.get(c.runId) : undefined;
    if (r) r.costUsd += c.costUsd;
  }
}

class PostgresStore implements Store {
  private async db() {
    const [{ getDatabase }, schema] = await Promise.all([import("@/lib/db"), import("@/lib/db/schema")]);
    return { db: getDatabase(), ...schema };
  }
  async upsertProject(p: ProjectInsert) {
    const { db, projects } = await this.db();
    const rows = await db
      .insert(projects)
      .values({ ...p, title: p.title ?? "Untitled explainer" })
      .onConflictDoUpdate({
        target: projects.id,
        set: {
          brief: p.brief,
          character: p.character,
          voice: p.voice,
          ...(p.title ? { title: p.title } : {}),
          updatedAt: sql`now()`,
        },
        setWhere: eq(projects.userId, p.userId),
      })
      .returning();
    return (rows[0] as ProjectRecord | undefined) ?? null;
  }
  async getProject(id: string) {
    const { db, projects } = await this.db();
    const rows = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
    return (rows[0] as ProjectRecord | undefined) ?? null;
  }
  async updateProject(id: string, patch: ProjectPatch) {
    const { db, projects } = await this.db();
    await db.update(projects).set({ ...patch, updatedAt: sql`now()` }).where(eq(projects.id, id));
  }
  async createRun(r: RunInsert) {
    const { db, pipelineRuns } = await this.db();
    const rows = await db.insert(pipelineRuns).values({ ...r, status: "queued" }).returning();
    return rows[0] as RunRecord;
  }
  async getRun(id: string) {
    const { db, pipelineRuns } = await this.db();
    const rows = await db.select().from(pipelineRuns).where(eq(pipelineRuns.id, id)).limit(1);
    return (rows[0] as RunRecord | undefined) ?? null;
  }
  async updateRun(id: string, patch: RunPatch) {
    const { db, pipelineRuns } = await this.db();
    await db.update(pipelineRuns).set({ ...patch, updatedAt: sql`now()` }).where(eq(pipelineRuns.id, id));
  }
  async logLlmCall(c: LlmCallRecord) {
    const { db, llmCalls, pipelineRuns } = await this.db();
    await db.insert(llmCalls).values(c);
    if (c.runId && c.costUsd) {
      await db
        .update(pipelineRuns)
        .set({ costUsd: sql`${pipelineRuns.costUsd} + ${c.costUsd}` })
        .where(and(eq(pipelineRuns.id, c.runId)));
    }
  }
}

const g = globalThis as unknown as { vidlashStore?: Store };
export const store: Store = (g.vidlashStore ??= isDatabaseConfigured() ? new PostgresStore() : new MemoryStore());
export const usingMemoryStore = () => store instanceof MemoryStore;
