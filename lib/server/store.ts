import "server-only";
import { and, asc, desc, eq, ne, notInArray, sql } from "drizzle-orm";
import { DEFAULT_PLANS, type CreditPlan } from "@/lib/billing/pricing";
import { isDatabaseConfigured } from "@/lib/db/connection";

/**
 * Persistence for projects, pipeline runs and LLM usage. Uses Supabase
 * Postgres when DATABASE_URL is configured; otherwise an in-process store so
 * local development works before the database password is set (data is lost
 * on restart, and it only works while Next.js and the Inngest handler share
 * one process, which is the case under `next dev`).
 */

export type RunKind = "script" | "assets" | "video";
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

export type LedgerKind = "grant" | "spend" | "refund" | "purchase" | "adjust";

export type LedgerEntry = {
  id: string;
  userId: string;
  delta: number;
  kind: LedgerKind;
  reason: string;
  runId: string | null;
  purchaseId: string | null;
  idempotencyKey: string;
  createdAt: string;
};

export type LedgerInsert = Pick<LedgerEntry, "userId" | "delta" | "kind" | "reason" | "idempotencyKey"> &
  Partial<Pick<LedgerEntry, "runId" | "purchaseId">>;

type ProjectInsert = Pick<ProjectRecord, "id" | "userId" | "brief" | "character" | "voice"> & { title?: string };
type ProjectPatch = Partial<Omit<ProjectRecord, "id" | "userId" | "createdAt" | "updatedAt">>;
type RunInsert = Pick<RunRecord, "id" | "userId" | "projectId" | "kind"> & Partial<Pick<RunRecord, "sceneId" | "input" | "stage">>;
type RunPatch = Partial<Pick<RunRecord, "status" | "stage" | "progress" | "output" | "error">>;

export interface Store {
  /** Ensures a project exists for the run FK. Existing inputs are updated only by a successful claim. */
  ensureProject(p: ProjectInsert): Promise<ProjectRecord | null>;
  getProject(id: string): Promise<ProjectRecord | null>;
  updateProject(id: string, patch: ProjectPatch): Promise<void>;
  /** Only the caller that inserts the row may debit credits and dispatch work. */
  createRun(r: RunInsert): Promise<RunRecord | null>;
  latestRun(projectId: string, kind: RunKind): Promise<Pick<RunRecord, "id" | "status"> | null>;
  getRun(id: string): Promise<RunRecord | null>;
  updateRun(id: string, patch: RunPatch): Promise<void>;
  logLlmCall(c: LlmCallRecord): Promise<void>;

  /** Active credit packs, cheapest first. */
  listPlans(): Promise<CreditPlan[]>;
  getPlan(id: string): Promise<CreditPlan | null>;
  balance(userId: string): Promise<number>;
  ledger(userId: string, limit: number): Promise<LedgerEntry[]>;
  /** Adds a ledger row unless its idempotency key exists. Returns whether it was added. */
  addLedger(entry: LedgerInsert): Promise<boolean>;
  /**
   * Debits `-entry.delta` credits only if the balance covers it, atomically per
   * user. Idempotent: a repeated key succeeds without charging again.
   */
  spend(entry: LedgerInsert): Promise<{ ok: boolean; balance: number }>;
  findLedger(idempotencyKey: string): Promise<LedgerEntry | null>;
}

const now = () => new Date().toISOString();

class MemoryStore implements Store {
  projects = new Map<string, ProjectRecord>();
  runs = new Map<string, RunRecord>();
  calls: LlmCallRecord[] = [];

  async ensureProject(p: ProjectInsert) {
    const existing = this.projects.get(p.id);
    if (existing) return existing.userId === p.userId ? structuredClone(existing) : null;
    const record: ProjectRecord = {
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
    if (this.runs.has(r.id)) return null;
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
  async latestRun(projectId: string, kind: RunKind) {
    let latest = null;
    for (const run of this.runs.values()) {
      if (run.projectId === projectId && run.kind === kind && run.status !== "failed") latest = { id: run.id, status: run.status };
    }
    return latest;
  }
  async getRun(id: string) {
    const r = this.runs.get(id);
    return r ? structuredClone(r) : null;
  }
  async updateRun(id: string, patch: RunPatch) {
    const r = this.runs.get(id);
    if (r && r.status !== "done" && r.status !== "failed") this.runs.set(id, { ...r, ...structuredClone(patch), updatedAt: now() });
  }
  async logLlmCall(c: LlmCallRecord) {
    this.calls.push(c);
    const r = c.runId ? this.runs.get(c.runId) : undefined;
    if (r) r.costUsd += c.costUsd;
  }

  entries: LedgerEntry[] = [];
  async listPlans() {
    return structuredClone(DEFAULT_PLANS);
  }
  async getPlan(id: string) {
    return structuredClone(DEFAULT_PLANS.find((p) => p.id === id) ?? null);
  }
  private sum(userId: string) {
    return this.entries.reduce((sum, e) => (e.userId === userId ? sum + e.delta : sum), 0);
  }
  async balance(userId: string) {
    return this.sum(userId);
  }
  async ledger(userId: string, limit: number) {
    return structuredClone(this.entries.filter((e) => e.userId === userId).reverse().slice(0, limit));
  }
  async addLedger(entry: LedgerInsert) {
    if (this.entries.some((e) => e.idempotencyKey === entry.idempotencyKey)) return false;
    this.entries.push({ runId: null, purchaseId: null, ...entry, id: crypto.randomUUID(), createdAt: now() });
    return true;
  }
  async spend(entry: LedgerInsert) {
    // No await between the check and the insert, so concurrent spends can't both pass.
    const balance = this.sum(entry.userId);
    if (this.entries.some((e) => e.idempotencyKey === entry.idempotencyKey)) return { ok: true, balance };
    if (balance + entry.delta < 0) return { ok: false, balance };
    this.entries.push({ runId: null, purchaseId: null, ...entry, id: crypto.randomUUID(), createdAt: now() });
    return { ok: true, balance: balance + entry.delta };
  }
  async findLedger(key: string) {
    return structuredClone(this.entries.find((e) => e.idempotencyKey === key) ?? null);
  }
}

/** Postgres implementation of the credit methods, mixed into PostgresStore below. */
class PostgresCredits {
  protected async db() {
    const [{ getDatabase }, schema] = await Promise.all([import("@/lib/db"), import("@/lib/db/schema")]);
    return { db: getDatabase(), ...schema };
  }
  async listPlans(): Promise<CreditPlan[]> {
    const { db, creditPlans } = await this.db();
    const rows = await db.select().from(creditPlans).where(eq(creditPlans.active, true)).orderBy(asc(creditPlans.sortOrder));
    return rows.map(toPlan);
  }
  async getPlan(id: string) {
    const { db, creditPlans } = await this.db();
    const rows = await db
      .select()
      .from(creditPlans)
      .where(and(eq(creditPlans.id, id), eq(creditPlans.active, true)))
      .limit(1);
    return rows[0] ? toPlan(rows[0]) : null;
  }
  async balance(userId: string) {
    const { db, creditLedger } = await this.db();
    const rows = await db
      .select({ total: sql<number>`coalesce(sum(${creditLedger.delta}), 0)::int` })
      .from(creditLedger)
      .where(eq(creditLedger.userId, userId));
    return Number(rows[0]?.total ?? 0);
  }
  async ledger(userId: string, limit: number) {
    const { db, creditLedger } = await this.db();
    const rows = await db
      .select()
      .from(creditLedger)
      .where(eq(creditLedger.userId, userId))
      .orderBy(desc(creditLedger.createdAt))
      .limit(limit);
    return rows as LedgerEntry[];
  }
  async addLedger(entry: LedgerInsert) {
    const { db, creditLedger } = await this.db();
    const rows = await db
      .insert(creditLedger)
      .values(entry)
      .onConflictDoNothing({ target: creditLedger.idempotencyKey })
      .returning({ id: creditLedger.id });
    return rows.length > 0;
  }
  async spend(entry: LedgerInsert) {
    const { db, creditLedger } = await this.db();
    return db.transaction(async (tx) => {
      // Serialise spends per user so two requests can't both pass the balance check.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${entry.userId}))`);
      const rows = await tx
        .select({ total: sql<number>`coalesce(sum(${creditLedger.delta}), 0)::int` })
        .from(creditLedger)
        .where(eq(creditLedger.userId, entry.userId));
      const balance = Number(rows[0]?.total ?? 0);
      const seen = await tx
        .select({ id: creditLedger.id })
        .from(creditLedger)
        .where(eq(creditLedger.idempotencyKey, entry.idempotencyKey))
        .limit(1);
      if (seen.length) return { ok: true, balance };
      if (balance + entry.delta < 0) return { ok: false, balance };
      await tx.insert(creditLedger).values(entry);
      return { ok: true, balance: balance + entry.delta };
    });
  }
  async findLedger(key: string) {
    const { db, creditLedger } = await this.db();
    const rows = await db.select().from(creditLedger).where(eq(creditLedger.idempotencyKey, key)).limit(1);
    return (rows[0] as LedgerEntry | undefined) ?? null;
  }
}

function toPlan(r: { id: string; name: string; priceUsdCents: number; credits: number; bonusPct: number; tag: string | null }): CreditPlan {
  return { id: r.id, name: r.name, priceUsd: r.priceUsdCents / 100, credits: r.credits, bonusPct: r.bonusPct, tag: r.tag };
}

class PostgresStore extends PostgresCredits implements Store {
  async ensureProject(p: ProjectInsert) {
    const { db, projects } = await this.db();
    const rows = await db
      .insert(projects)
      .values({ ...p, title: p.title ?? "Untitled explainer" })
      .onConflictDoNothing({ target: projects.id })
      .returning();
    const project = rows[0] ?? await this.getProject(p.id);
    return project?.userId === p.userId ? project : null;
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
    const rows = await db.insert(pipelineRuns).values({ ...r, status: "queued" })
      .onConflictDoNothing({ target: pipelineRuns.id }).returning();
    return (rows[0] as RunRecord | undefined) ?? null;
  }
  async latestRun(projectId: string, kind: RunKind) {
    const { db, pipelineRuns } = await this.db();
    const rows = await db.select({ id: pipelineRuns.id, status: pipelineRuns.status })
      .from(pipelineRuns)
      .where(and(eq(pipelineRuns.projectId, projectId), eq(pipelineRuns.kind, kind), ne(pipelineRuns.status, "failed")))
      .orderBy(desc(pipelineRuns.createdAt)).limit(1);
    return (rows[0] as Pick<RunRecord, "id" | "status"> | undefined) ?? null;
  }
  async getRun(id: string) {
    const { db, pipelineRuns } = await this.db();
    const rows = await db.select().from(pipelineRuns).where(eq(pipelineRuns.id, id)).limit(1);
    return (rows[0] as RunRecord | undefined) ?? null;
  }
  async updateRun(id: string, patch: RunPatch) {
    const { db, pipelineRuns } = await this.db();
    await db.update(pipelineRuns).set({ ...patch, updatedAt: sql`now()` }).where(and(eq(pipelineRuns.id, id), notInArray(pipelineRuns.status, ["done", "failed"])));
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

/**
 * Kept on globalThis so every route bundle (and hot reload) shares one store.
 * Bump STORE_VERSION when the Store interface changes, so a running dev server
 * swaps an old in-memory instance for one with the new methods.
 */
const STORE_VERSION = 3;
const g = globalThis as unknown as { vidlashStore?: Store; vidlashStoreVersion?: number };
if (!g.vidlashStore || g.vidlashStoreVersion !== STORE_VERSION) {
  g.vidlashStore = isDatabaseConfigured() ? new PostgresStore() : new MemoryStore();
  g.vidlashStoreVersion = STORE_VERSION;
}
export const store: Store = g.vidlashStore;
export const usingMemoryStore = () => !isDatabaseConfigured();
