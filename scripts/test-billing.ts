// VidLash billing on a disposable in-process PostgreSQL (PGlite) and the local
// Dodo Payments stand-in. It applies the real migrations, then checks that a
// live paid month grants credits and the export entitlement once, that a
// refund takes them back, that test-mode payments never touch credits, and
// that the runtime role cannot read billing rows. No network or credentials.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { paidMonthHooks, VIDLASH_PLANS } from "@/lib/billing/payments";
import { DEFAULT_PLANS } from "@/lib/billing/pricing";
import { DodoGateway, type DodoConfig } from "@/lib/payments/dodo";
import { PostgresBillingStore } from "@/lib/payments/postgres-store";
import { BillingService } from "@/lib/payments/service";
import { pgliteClient } from "@/lib/payments/sql-clients";
import { FAKE_CARDS, startFakeDodo, type FakeDodo } from "@/lib/payments/testing/fake-dodo";

const db = new PGlite();
let fake: FakeDodo;
let receiver: Server;
let live: BillingService;
let test: BillingService;

async function as<T>(role: string, work: () => Promise<T>) {
  await db.exec(`SET ROLE ${role}`);
  try {
    return await work();
  } finally {
    await db.exec("RESET ROLE");
  }
}

async function balance(user: string) {
  const rows = await db.query<{ total: number | null }>(
    "SELECT sum(delta)::int AS total FROM public.credit_ledger WHERE user_id = $1",
    [user],
  );
  return rows.rows[0].total ?? 0;
}

async function entitled(user: string) {
  // The export check's exact query, as the runtime role.
  return as("vidlash_app", async () => {
    const rows = await db.query(
      `SELECT plan_id FROM vidlash.subscription_periods
       WHERE user_id = $1 AND revoked_at IS NULL AND starts_at <= now() AND now() < ends_at`,
      [user],
    );
    return rows.rows.length > 0;
  });
}

async function subscribe(service: BillingService, user: string, planId = "creator-monthly") {
  const started = await service.startCheckout({
    user: { id: user, email: `${user.slice(0, 8)}@example.com` },
    planId,
    returnUrl: (id) => `https://app.vidlash.si/billing/return?checkout=${id}`,
    cancelUrl: "https://app.vidlash.si/",
  });
  await fake.pay(new URL(started.url).pathname.split("/").pop()!);
  await fake.settle();
  return started;
}

before(async () => {
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE vidlash_app;
    CREATE SCHEMA vidlash;
    GRANT USAGE ON SCHEMA vidlash TO vidlash_app;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE SQL AS $$SELECT null::uuid$$;
    CREATE TABLE public.pipeline_runs(id uuid PRIMARY KEY);`);
  await db.exec(await readFile("drizzle/0003_credits.sql", "utf8"));
  await db.exec(await readFile("scripts/db/subscription-periods.sql", "utf8"));
  const billing = await readFile("scripts/db/billing.sql", "utf8");
  await db.exec(billing);
  await db.exec(billing);

  fake = await startFakeDodo();
  const products = Object.fromEntries(
    VIDLASH_PLANS.map((plan) => [
      plan.key,
      fake.addProduct({ name: `VidLash ${plan.name}`, priceCents: plan.priceCents }).product_id,
    ]),
  ) as DodoConfig["products"];
  // Webhooks arrive while the test may hold another role; serialize them.
  let queue = Promise.resolve();
  receiver = createServer((message, response) => {
    const chunks: Buffer[] = [];
    message.on("data", (chunk: Buffer) => chunks.push(chunk));
    message.on("end", () => {
      const headers = new Headers();
      for (const [key, value] of Object.entries(message.headers)) {
        if (typeof value === "string") headers.set(key, value);
      }
      const target = message.url === "/live" ? live : test;
      queue = queue.then(async () => {
        const result = await as("vidlash_billing", () =>
          target.handleWebhook("dodo", headers, Buffer.concat(chunks).toString("utf8")),
        );
        response.writeHead(result.status, { "content-type": "application/json" });
        response.end(JSON.stringify(result));
      });
    });
  });
  await new Promise<void>((resolve) => receiver.listen(0, "127.0.0.1", resolve));
  const port = (receiver.address() as AddressInfo).port;
  const liveHook = fake.addWebhook(`http://127.0.0.1:${port}/live`);
  const store = new PostgresBillingStore(pgliteClient(db), "vidlash", paidMonthHooks);
  const base = { apiKey: fake.apiKey, products, brandId: null } as const;
  live = new BillingService({
    app: "vidlash",
    plans: VIDLASH_PLANS,
    store,
    gateways: [
      new DodoGateway({
        ...base,
        webhookKey: liveHook.secret,
        environment: "live_mode",
        fetch: (input, init) => fetch(String(input).replace("https://live.dodopayments.com", fake.url), init),
      }),
    ],
  });
  const testHook = fake.addWebhook(`http://127.0.0.1:${port}/test`);
  test = new BillingService({
    app: "vidlash",
    plans: VIDLASH_PLANS,
    store,
    gateways: [new DodoGateway({ ...base, webhookKey: testHook.secret, environment: "test_mode", baseUrl: fake.url })],
  });
});

after(async () => {
  await fake?.close();
  await new Promise<void>((resolve) => receiver?.close(() => resolve()));
  await db.close();
});

describe("VidLash billing on Postgres", () => {
  it("matches the shared catalog and VidLash's credit plans", () => {
    for (const plan of VIDLASH_PLANS) {
      const credits = DEFAULT_PLANS.find((item) => item.id === plan.id)!;
      assert.equal(credits.priceUsd * 100, plan.priceCents, plan.id);
      assert.equal(credits.credits * 10, plan.priceCents, "record_paid_month checks credits * 10 = cents");
    }
  });

  it("lets an active complimentary user buy a pack without creating a provider subscription", async (t) => {
    const previous = process.env.VIDLASH_PAID_PERIODS;
    process.env.VIDLASH_PAID_PERIODS = "1";
    t.after(() => {
      if (previous === undefined) delete process.env.VIDLASH_PAID_PERIODS;
      else process.env.VIDLASH_PAID_PERIODS = previous;
    });
    const owner = randomUUID();
    const now = new Date().toISOString();
    await db.query(
      `WITH complimentary AS (
         INSERT INTO public.credit_purchases (user_id, plan_id, price_usd_cents, credits, status)
         VALUES ($1, 'pro-monthly', 0, 4990, 'complimentary') RETURNING id
       )
       INSERT INTO vidlash.subscription_periods
         (purchase_id, user_id, plan_id, provider, invoice, starts_at, ends_at)
       SELECT id, $1, 'pro-monthly', 'complimentary', id::text, now(), now() + interval '30 days'
       FROM complimentary`,
      [owner],
    );
    const store = new PostgresBillingStore(pgliteClient(db), "vidlash", paidMonthHooks);
    const gateway = new DodoGateway({
      environment: "live_mode", apiKey: "fixture", webhookKey: "fixture", brandId: null,
      products: { starter: "starter", business: "business", enterprise: "enterprise" },
      creditProducts: { "credit-10000": "pack100" },
    });
    const sessionId = "complimentary-pack-session";
    const url = "https://example.test/credit-checkout";
    const session = t.mock.method(gateway, "createCheckout", async (input: Parameters<DodoGateway["createCheckout"]>[0]) => {
      assert.equal(input.productId, "pack100");
      return { url, sessionId };
    });
    const service = new BillingService({ app: "vidlash", plans: VIDLASH_PLANS, store, gateways: [gateway] });
    const start = (id: string, planId: string) => service.startCheckout({
      user: { id }, planId,
      returnUrl: () => "https://app.vidlash.si/billing/return",
      cancelUrl: "https://app.vidlash.si/",
    });

    assert.equal(await entitled(owner), true);
    const checkout = await as("vidlash_billing", async () => {
      assert.equal(await store.activePeriod(owner, now, true), null);
      assert.equal(await store.hasActivePlan(owner, new Date().toISOString(), false), false);
      await assert.rejects(start(randomUUID(), "credit-10000"), { code: "active_plan_required" });
      await assert.rejects(start(owner, "pro-monthly"), { code: "already_subscribed" });
      return start(owner, "credit-10000");
    });
    assert.equal(checkout.url, url);
    assert.equal(session.mock.callCount(), 1);

    t.mock.method(gateway, "checkoutPaymentId", async () => "payment-complimentary-pack");
    t.mock.method(gateway, "getPayment", async () => ({
      paymentId: "payment-complimentary-pack", checkoutSessionId: sessionId, subscriptionId: null,
      customerId: "purchaser", status: "succeeded", currency: "USD", settlementCurrency: "USD",
      totalCents: 99_900, taxCents: 0, chargeType: null, servicePeriods: [],
      products: [{ productId: "pack100", quantity: 1 }],
      metadata: { app: "vidlash", user_id: owner, checkout_id: checkout.checkoutId, plan_id: "credit-10000" },
      refundedCents: 0, disputeLost: false, createdAt: now,
    }));
    for (let i = 0; i < 2; i++) {
      const receipt = await as("vidlash_billing", () => service.confirmCheckout(owner, checkout.checkoutId));
      assert.equal(receipt.credits, 10_000);
      assert.equal(await balance(owner), 10_000);
    }
    await db.query("UPDATE vidlash.subscription_periods SET revoked_at = now() WHERE user_id = $1", [owner]);
    await as("vidlash_billing", () => assert.rejects(start(owner, "credit-10000"), { code: "active_plan_required" }));
  });

  it("keeps a manual Business grant until Enterprise payment succeeds", async (t) => {
    const previous = process.env.VIDLASH_PAID_PERIODS;
    process.env.VIDLASH_PAID_PERIODS = "1";
    t.after(() => {
      if (previous === undefined) delete process.env.VIDLASH_PAID_PERIODS;
      else process.env.VIDLASH_PAID_PERIODS = previous;
    });
    const user = randomUUID();
    await db.query(
      `WITH gift AS (
        INSERT INTO public.credit_purchases (user_id, plan_id, price_usd_cents, credits, status)
        VALUES ($1, 'pro-monthly', 0, 4990, 'complimentary') RETURNING id
      )
      INSERT INTO vidlash.subscription_periods
        (purchase_id, user_id, plan_id, provider, invoice, starts_at, ends_at)
      SELECT id, $1, 'pro-monthly', 'manual_grant', id::text, now(), now() + interval '30 days'
      FROM gift`, [user],
    );
    const start = (planId: string) => live.startCheckout({
      user: { id: user }, planId,
      returnUrl: id => `https://app.vidlash.si/billing/return?checkout=${id}`,
      cancelUrl: "https://app.vidlash.si/",
    });
    const active = async () => (await db.query(
      "SELECT plan_id FROM vidlash.subscription_periods WHERE user_id=$1 AND revoked_at IS NULL", [user],
    )).rows;
    await as("vidlash_billing", () => assert.rejects(start("pro-monthly"), { code: "already_subscribed" }));
    const checkout = await as("vidlash_billing", () => start("studio-monthly"));
    const session = new URL(checkout.url).pathname.split("/").pop()!;
    assert.deepEqual(await active(), [{ plan_id: "pro-monthly" }]);
    await fake.pay(session, { card: FAKE_CARDS.declined });
    await fake.settle();
    assert.deepEqual(await active(), [{ plan_id: "pro-monthly" }]);
    await fake.pay(session);
    await fake.settle();
    assert.deepEqual(await active(), [{ plan_id: "studio-monthly" }]);
    assert.equal(await balance(user), 9990);
  });

  it("ships the generated shared billing tables", async () => {
    const sql = await readFile("scripts/db/billing.sql", "utf8");
    const { billingTablesSql } = await import("@/lib/payments/postgres-store");
    assert.ok(sql.includes(billingTablesSql("vidlash", "vidlash_billing")), "regenerate scripts/db/billing.sql");
  });

  it("grants a live paid month, its credits and exports once, then reverses a refund", async () => {
    const user = randomUUID();
    const before = await balance(user);
    const { checkoutId } = await subscribe(live, user);
    assert.equal(await balance(user), before + 990);
    assert.equal(await entitled(user), true);
    const status = await as("vidlash_billing", () => live.status(user));
    assert.equal(status.current?.planId, "creator-monthly");
    assert.equal(
      (await as("vidlash_billing", () => live.confirmCheckout(user, checkoutId))).status,
      "paid",
    );
    const paid = fake.deliveries.findIndex((item) => item.type === "payment.succeeded" && item.endpoint.endsWith("/live"));
    fake.redeliver(paid);
    await fake.settle();
    assert.equal(await balance(user), before + 990, "a redelivered webhook grants nothing");
    const payment = [...fake.payments.values()].find((item) => item.metadata.user_id === user)!;
    fake.refund(payment.payment_id);
    await fake.settle();
    assert.equal(await balance(user), before, "the refund takes the month's credits back");
    assert.equal(await entitled(user), false);
    const purchase = await db.query<{ status: string }>(
      "SELECT status FROM public.credit_purchases WHERE provider_ref = $1",
      [payment.payment_id],
    );
    assert.equal(purchase.rows[0].status, "refunded");
  });

  it("switches after payment and keeps both full credit grants", async () => {
    const user = randomUUID();
    await subscribe(live, user);
    const old = [...fake.subscriptions.values()].find(item => item.metadata.user_id === user)!;
    await subscribe(live, user, "pro-monthly");
    assert.equal(old.status, "cancelled");
    assert.equal((await live.status(user)).current?.planId, "pro-monthly");
    assert.equal(await balance(user), 990 + 4990);
    const access = await db.query("SELECT plan_id FROM vidlash.subscription_periods WHERE user_id=$1 AND revoked_at IS NULL", [user]);
    assert.deepEqual(access.rows, [{ plan_id: "pro-monthly" }]);
  });

  it("renews on the billing date and refuses a duplicate plan", async () => {
    const user = randomUUID();
    await subscribe(live, user);
    const second = await live.startCheckout({
      user: { id: user },
      planId: "creator-monthly",
      returnUrl: (id) => `https://app.vidlash.si/billing/return?checkout=${id}`,
      cancelUrl: "https://app.vidlash.si/",
    }).catch((error: Error & { status?: number }) => error);
    assert.equal((second as { status?: number }).status, 409, "a held plan blocks a second checkout");
    // Move the first month into the past, as if its billing date has arrived.
    await db.query(
      `UPDATE vidlash.subscription_periods SET starts_at = starts_at - interval '32 days',
         ends_at = ends_at - interval '32 days' WHERE user_id = $1`,
      [user],
    );
    await db.query(
      `UPDATE vidlash.billing_periods SET starts_at = starts_at - interval '32 days',
         ends_at = ends_at - interval '32 days' WHERE user_id = $1`,
      [user],
    );
    assert.equal(await entitled(user), false);
    const subscription = [...fake.subscriptions.values()].find((item) => item.metadata.user_id === user)!;
    fake.renew(subscription.subscription_id, { now: true });
    await fake.settle();
    assert.equal(await entitled(user), true);
    assert.equal(await balance(user), 1980);
  });

  it("keeps test-mode payments out of credits and exports", async () => {
    const user = randomUUID();
    await subscribe(test, user, "studio-monthly");
    assert.equal(await balance(user), 0);
    assert.equal(await entitled(user), false);
    const rows = await db.query<{ livemode: boolean }>(
      "SELECT livemode FROM vidlash.billing_periods WHERE user_id = $1",
      [user],
    );
    assert.deepEqual(rows.rows, [{ livemode: false }]);
    assert.equal((await as("vidlash_billing", () => test.status(user))).current?.planId, "studio-monthly");
  });

  it("keeps billing rows and functions away from the runtime and API roles", async () => {
    for (const role of ["vidlash_app", "anon", "authenticated"]) {
      await as(role, async () => {
        await assert.rejects(db.query("SELECT * FROM vidlash.billing_periods"), /permission denied/);
        await assert.rejects(db.query("SELECT vidlash.revoke_paid_month('dodo', 'x', 'y')"), /permission denied/);
      });
    }
  });
});
