CREATE TABLE "credit_ledger" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"delta" integer NOT NULL,
	"kind" text NOT NULL,
	"reason" text NOT NULL,
	"run_id" uuid,
	"purchase_id" uuid,
	"idempotency_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "credit_ledger_idempotency_key_unique" UNIQUE("idempotency_key")
);
--> statement-breakpoint
ALTER TABLE "credit_ledger" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "credit_plans" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"price_usd_cents" integer NOT NULL,
	"credits" integer NOT NULL,
	"bonus_pct" integer DEFAULT 0 NOT NULL,
	"tag" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "credit_plans_positive" CHECK ("credit_plans"."price_usd_cents" > 0 and "credit_plans"."credits" > 0)
);
--> statement-breakpoint
ALTER TABLE "credit_plans" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "credit_purchases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"plan_id" text NOT NULL,
	"price_usd_cents" integer NOT NULL,
	"credits" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"provider" text,
	"provider_ref" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"paid_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "credit_purchases" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "credit_ledger" ADD CONSTRAINT "credit_ledger_run_id_pipeline_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."pipeline_runs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_ledger" ADD CONSTRAINT "credit_ledger_purchase_id_credit_purchases_id_fk" FOREIGN KEY ("purchase_id") REFERENCES "public"."credit_purchases"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_purchases" ADD CONSTRAINT "credit_purchases_plan_id_credit_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."credit_plans"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "credit_ledger_user_idx" ON "credit_ledger" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "credit_purchases_user_idx" ON "credit_purchases" USING btree ("user_id");--> statement-breakpoint
CREATE POLICY "credit_ledger_select_own" ON "credit_ledger" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.uid())::text = "credit_ledger"."user_id");--> statement-breakpoint
CREATE POLICY "credit_plans_select_all" ON "credit_plans" AS PERMISSIVE FOR SELECT TO "anon", "authenticated" USING ("credit_plans"."active");--> statement-breakpoint
CREATE POLICY "credit_purchases_select_own" ON "credit_purchases" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.uid())::text = "credit_purchases"."user_id");--> statement-breakpoint
INSERT INTO "credit_plans" ("id", "name", "price_usd_cents", "credits", "bonus_pct", "tag", "sort_order") VALUES
	('starter', 'Starter', 100000, 10000, 0, NULL, 1),
	('growth', 'Growth', 500000, 52500, 5, 'Most popular', 2),
	('scale', 'Scale', 1000000, 110000, 10, 'Best value', 3)
ON CONFLICT ("id") DO UPDATE SET
	"name" = EXCLUDED."name",
	"price_usd_cents" = EXCLUDED."price_usd_cents",
	"credits" = EXCLUDED."credits",
	"bonus_pct" = EXCLUDED."bonus_pct",
	"tag" = EXCLUDED."tag",
	"sort_order" = EXCLUDED."sort_order";
