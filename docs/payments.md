# Payments

Start with the [shared payments engineering handoff](payments/README.md) for incident history, new gateway acceptance, and current release evidence. This page records app-specific setup.

The shared core supports [Razorpay U.S. and weighted routing](../lib/payments/README.md#razorpay-setup)
alongside Dodo Payments. Cashfree is excluded by the USD settlement policy.
The setup below covers Dodo Payments.

VidLash, Gateleaf and Siftwake share one payments core, `lib/payments`, which
is byte-for-byte identical in all three repositories (see
[its README](../lib/payments/README.md)). This page covers VidLash's wiring.

## What customers buy

| Plan | Price | Monthly credits |
| --- | ---: | ---: |
| Starter (`creator-monthly`) | $99 / month | 990 |
| Business (`pro-monthly`) | $499 / month | 4,990 |
| Enterprise (`studio-monthly`) | $999 / month | 9,990 |

Prices are in **US dollars only**. Checkout sends `billing_currency: USD`,
turns off currency selection and discount codes, and every payment is read back
from Dodo and checked for USD and the exact plan amount before access is
granted. Tax may be added on top by Dodo as merchant of record.

## Flow

1. The plan dialog (`components/billing/use-billing.tsx`) calls
   `POST /api/billing/checkout { planId }` and sends the browser to Dodo's
   hosted checkout.
2. After paying, Dodo returns the customer to `/billing/return?checkout=<id>`.
   That page polls `GET /api/billing/checkout?id=`, which reads the payment
   back from Dodo and applies it, so the plan turns on without waiting for the
   webhook.
3. Dodo also calls `POST /api/billing/webhooks/dodo` (Standard Webhooks
   signature). Duplicates and retries are recorded once in `billing_events`.
4. A paid month calls `vidlash.record_paid_month`, which grants the plan's
   credits and the export entitlement (`vidlash.subscription_periods`) in the
   same transaction as the billing row. Renewals repeat this each month.
5. **Manage billing** opens Dodo's customer portal (cancel, change card,
   invoices). Cancelling keeps access until the paid month ends. A full refund
   or a lost dispute runs `vidlash.revoke_paid_month`, which ends the month and
   takes its credits back once (the balance can go below zero if they were
   spent).

Test-mode payments never call the paid-month functions on Postgres: they are
recorded with `livemode = false` and never grant credits or exports in the
shared database. Local offline runs keep billing in memory and do grant the
month's credits, so the whole flow can be rehearsed on a laptop.

The workspace and credit packs page render the signed-in account from VidLash’s ledger and active plan entitlement. `GET /api/user` returns the same private snapshot and offer prices so the client can refresh after spending or receiving credits. Viewing the balance does not reconcile payments with the provider. Checkout confirmation and billing management still verify provider records.

Active complimentary months are eligible for one-time credit packs, just like provider-funded months. Both the eligibility check and the checkout reservation use VidLash’s entitlement table in live mode. A complimentary month has no provider subscription to cancel. A different monthly plan can replace it at full price. The verified payment transaction ends the grant and records the new paid month together. Failed checkout leaves access and credits intact.

## Settings

| Variable | Notes |
| --- | --- |
| `DODO_PAYMENTS_API_KEY` | Secret. Test-mode key for the sandbox, live key for production. |
| `DODO_PAYMENTS_WEBHOOK_KEY` | Secret `whsec_…` of VidLash's own webhook endpoint. |
| `DODO_PAYMENTS_ENVIRONMENT` | `test_mode` (default) or `live_mode`. |
| `DODO_PAYMENTS_PRODUCT_STARTER`, `_BUSINESS`, `_ENTERPRISE` | VidLash's product IDs. |
| `DODO_PAYMENTS_BRAND_ID` | VidLash's brand in the shared Dodo business. |
| `PAYMENT_GATEWAYS` | `dodo:100`. Later gateways are added with weights. |
| `BILLING_DATABASE_URL` | Secret. The `vidlash_billing` login, never the runtime `vidlash_app` login. |
| `VIDLASH_PAID_PERIODS` | Must stay `1` so exports read the paid months. |

Without `BILLING_DATABASE_URL`, a hosted deployment keeps checkout closed and
`/api/plans` reports `checkoutAvailable: false`. With all settings present it
reports `true`.

## Database (shared Supabase project)

Apply [scripts/db/billing.sql](../scripts/db/billing.sql) as the owner after
`subscription-periods.sql`, in one transaction. It creates the five billing
tables in the `vidlash` schema, the `vidlash_billing` role (no login yet),
grants that role exactly what `record_paid_month` touches, and adds
`revoke_paid_month`. `vidlash_app` gains nothing, so `node scripts/db/check.mjs`
still passes. Then enable the billing login privately:

```sql
ALTER ROLE vidlash_billing LOGIN PASSWORD '<private>';
```

Gateleaf (`gateleaf` schema, `gateleaf_billing`) and Siftwake (`siftwake`
schema, `siftwake_billing`) use the same table definitions in their own
schemas. No billing role can read another app's schema.

## Dodo dashboard (one business, three brands)

1. Keep **Adaptive Currency off** and choose a **USD payout account**.
2. With the test-mode key in the environment, create VidLash's brand, products
   and webhook, and write the settings to a private file:

   ```sh
   DODO_PAYMENTS_API_KEY=... node --import tsx lib/payments/cli/dodo-setup.ts \
     --app vidlash --brand VidLash --site https://app.vidlash.si \
     --out ~/.config/vidlash/dodo-test.env
   ```

   Products bill monthly with a 20-year subscription period, in USD, tax
   category `saas`. Rerunning reuses them. Repeat with
   `DODO_PAYMENTS_ENVIRONMENT=live_mode` and the live key for production.
3. Leave plan changes and discount codes off. A prorated plan change is not
   applied automatically; it is recorded as `rejected` for review.

## Testing

- `npm run test:payments`: the shared contract tests (signatures, routing,
  full lifecycle against the local Dodo stand-in, memory and Postgres stores,
  route handlers) and the manifest check that keeps the folder identical.
- `npm run test:billing`: VidLash's migrations on PGlite: credits and exports
  granted once for a live month, refund reversal, renewal on the billing
  date, an overlapping second subscription refused, test mode kept out of
  credits, and no access for `vidlash_app`, `anon` or `authenticated`.
- Local rehearsal without a sandbox key: run the stand-in and pass its
  settings to the offline app.

  ```sh
  node --import tsx lib/payments/cli/fake-dodo.ts --port 4790 --env-dir /tmp/dodo \
    --app vidlash=VidLash=http://localhost:3001
  set -a; . /tmp/dodo/vidlash.env; set +a; npm run dev
  ```

  Pay with `4242 4242 4242 4242`; `4000 0000 0000 0002` is declined.
  `POST http://127.0.0.1:4790/__fake/renew/<subscription>` (body `{"now":true}`),
  `/__fake/refund/<payment>` and `/__fake/cancel/<subscription>` drive the
  rest of the lifecycle.
- Sandbox: run `dodo-setup.ts` with the test key and the public URL of a
  tunnel to the local app, then pay on Dodo's test checkout with Dodo's test
  cards.

## Operations

- Rejected payments (wrong currency or amount, overlapping subscription) are
  acknowledged so Dodo stops retrying, logged as `[vidlash billing] Payment not
  applied`, and kept in `vidlash.billing_events`
  (`outcome LIKE 'rejected:%'`). Refund those in the Dodo dashboard.
- Webhooks that fail to process return 500, so Dodo retries them (up to 8
  attempts over about a day).
