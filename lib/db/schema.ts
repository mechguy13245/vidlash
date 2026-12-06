import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgPolicy,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { anonRole, authenticatedRole, authUsers } from "drizzle-orm/supabase";

export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id")
      .primaryKey()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }),
    username: text("username").unique(),
    fullName: text("full_name"),
    avatarUrl: text("avatar_url"),
    website: text("website"),
  },
  (table) => [
    check(
      "username_length",
      sql`${table.username} is null or char_length(${table.username}) >= 3`,
    ),
    pgPolicy("profiles_select_own", {
      for: "select",
      to: authenticatedRole,
      using: sql`(select auth.uid()) = ${table.id}`,
    }),
    pgPolicy("profiles_insert_own", {
      for: "insert",
      to: authenticatedRole,
      withCheck: sql`(select auth.uid()) = ${table.id}`,
    }),
    pgPolicy("profiles_update_own", {
      for: "update",
      to: authenticatedRole,
      using: sql`(select auth.uid()) = ${table.id}`,
      withCheck: sql`(select auth.uid()) = ${table.id}`,
    }),
  ],
).enableRLS();

export type Profile = typeof profiles.$inferSelect;

/*
 * Generation pipeline. Server code writes these with the database owner role,
 * so RLS only lets signed-in users read their own rows.
 */
export const projects = pgTable(
  "projects",
  {
    id: uuid("id").primaryKey(),
    userId: text("user_id").notNull(),
    title: text("title").notNull().default("Untitled explainer"),
    brief: jsonb("brief").notNull(),
    character: jsonb("character").notNull(),
    voice: jsonb("voice").notNull(),
    factSheet: jsonb("fact_sheet"),
    angles: jsonb("angles"),
    hooks: jsonb("hooks"),
    chosenHookId: text("chosen_hook_id"),
    script: jsonb("script"),
    storyboard: jsonb("storyboard"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }).notNull().defaultNow(),
  },
  (table) => [
    index("projects_user_idx").on(table.userId),
    pgPolicy("projects_select_own", {
      for: "select",
      to: authenticatedRole,
      using: sql`(select auth.uid())::text = ${table.userId}`,
    }),
  ],
).enableRLS();

export const pipelineRuns = pgTable(
  "pipeline_runs",
  {
    id: uuid("id").primaryKey(),
    userId: text("user_id").notNull(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    sceneId: text("scene_id"),
    status: text("status").notNull(),
    stage: text("stage"),
    progress: integer("progress").notNull().default(0),
    input: jsonb("input"),
    output: jsonb("output"),
    error: text("error"),
    costUsd: doublePrecision("cost_usd").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" }).notNull().defaultNow(),
  },
  (table) => [
    index("pipeline_runs_project_idx").on(table.projectId),
    pgPolicy("pipeline_runs_select_own", {
      for: "select",
      to: authenticatedRole,
      using: sql`(select auth.uid())::text = ${table.userId}`,
    }),
  ],
).enableRLS();

export const llmCalls = pgTable(
  "llm_calls",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    runId: uuid("run_id").references(() => pipelineRuns.id, { onDelete: "set null" }),
    userId: text("user_id"),
    stage: text("stage").notNull(),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens").notNull(),
    outputTokens: integer("output_tokens").notNull(),
    cacheReadTokens: integer("cache_read_tokens").notNull().default(0),
    cacheWriteTokens: integer("cache_write_tokens").notNull().default(0),
    webSearches: integer("web_searches").notNull().default(0),
    costUsd: doublePrecision("cost_usd").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull().defaultNow(),
  },
  (table) => [index("llm_calls_run_idx").on(table.runId)],
).enableRLS();

/*
 * Credits. Balance = sum of ledger deltas. Every row has a unique
 * idempotency key (e.g. "spend:<runId>", "refund:<runId>", "grant:signup:<userId>")
 * so retries never charge, refund or grant twice.
 */
export const creditPlans = pgTable(
  "credit_plans",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    priceUsdCents: integer("price_usd_cents").notNull(),
    credits: integer("credits").notNull(),
    bonusPct: integer("bonus_pct").notNull().default(0),
    tag: text("tag"),
    sortOrder: integer("sort_order").notNull().default(0),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull().defaultNow(),
  },
  (table) => [
    check("credit_plans_positive", sql`${table.priceUsdCents} > 0 and ${table.credits} > 0`),
    pgPolicy("credit_plans_select_all", { for: "select", to: [anonRole, authenticatedRole], using: sql`${table.active}` }),
  ],
).enableRLS();

export const creditPurchases = pgTable(
  "credit_purchases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    planId: text("plan_id")
      .notNull()
      .references(() => creditPlans.id),
    priceUsdCents: integer("price_usd_cents").notNull(),
    credits: integer("credits").notNull(),
    /** pending | paid | expired | failed | cancelled */
    status: text("status").notNull().default("pending"),
    provider: text("provider"),
    providerRef: text("provider_ref"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull().defaultNow(),
    paidAt: timestamp("paid_at", { withTimezone: true, mode: "string" }),
  },
  (table) => [
    index("credit_purchases_user_idx").on(table.userId),
    pgPolicy("credit_purchases_select_own", {
      for: "select",
      to: authenticatedRole,
      using: sql`(select auth.uid())::text = ${table.userId}`,
    }),
  ],
).enableRLS();

export const creditLedger = pgTable(
  "credit_ledger",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    delta: integer("delta").notNull(),
    /** grant | spend | refund | purchase | adjust */
    kind: text("kind").notNull(),
    reason: text("reason").notNull(),
    runId: uuid("run_id").references(() => pipelineRuns.id, { onDelete: "set null" }),
    purchaseId: uuid("purchase_id").references(() => creditPurchases.id, { onDelete: "set null" }),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull().defaultNow(),
  },
  (table) => [
    index("credit_ledger_user_idx").on(table.userId, table.createdAt),
    pgPolicy("credit_ledger_select_own", {
      for: "select",
      to: authenticatedRole,
      using: sql`(select auth.uid())::text = ${table.userId}`,
    }),
  ],
).enableRLS();
