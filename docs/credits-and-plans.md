# VidLash credits and monthly plans

A user should know the cost before writing a script and before saving a file. A new account gets 30 welcome credits once. It can make one watermarked preview without subscribing. Watching examples, replaying a preview, reading the script and editing a draft cost nothing. An active paid month and a sufficient balance are both required for every clean file export.

Prices are a starting proposal. The $0.10 credit value comes from the previous pricing policy. Subscription amounts and the split between creation and export are new. Monthly plans are sold through a Dodo Payments hosted checkout in US dollars; see [payments](payments.md). Checkout stays closed until its settings and the billing database role are configured.

## Price list

| Action | Credits | USD value |
| --- | ---: | ---: |
| Start a quick lesson or submit a new version that changes the script, scenes or drawings | 30 | $3.00 |
| Change only the caption style of a finished video (narration and timing are reused) | 5 | $0.50 |
| Write or regenerate an Advanced Studio script | 30 | $3.00 |
| Prepare Studio assets, edit a scene or render a preview within an existing project | 0 | Included |
| Export an MP4, including a deliberate repeat download | 20 | $2.00 |
| Export a transcript or a VTT caption file | 1 per file | $0.10 |
| Create once and export one MP4 | 50 | $5.00 |

Both video lengths use the same price. Someone who used the welcome credits to prepare a preview can export that existing video for 20 credits as soon as a paid plan is active. They do not have to regenerate it.

| Monthly plan | USD per month | New credits each paid month | New videos with one MP4 each |
| --- | ---: | ---: | ---: |
| Starter | $99 | 990 | 19 |
| Business | $499 | 4,990 | 99 |
| Enterprise | $999 | 9,990 | 199 |

The video counts assume one start per idea and no additional files, and round down to whole videos. Each monthly allowance leaves 40 credits after the listed video count. For example, a creator who spends 30 credits to generate a lesson, 30 to revise it, 20 to export the revised MP4 and 1 on captions uses 81 credits. A 990-credit balance then has 909 remaining.

The public plan names and amounts match the landing page. Existing internal IDs (`creator-monthly`, `pro-monthly`, `studio-monthly`) remain unchanged so saved subscription periods keep their identities. Changing the catalog does not rewrite purchased credits or existing balances. The optional owner migration updates future catalog offers only; it is not run by deployment.

Unused credits carry over. Expiry stops export access even when the balance is positive. Users can use the remaining balance for new ideas and can regain export access with another paid month. Monthly grants are issued only for confirmed service periods. There is no automatic top-up, overdraft, annual commitment, or bonus. Existing balances are preserved. The old one-time credit packs do not establish an active monthly entitlement.

## Where a user sees the price

- The creator and Studio show the start price, the cost of a complete MP4 and the current balance. The balance opens the plan comparison and recent activity.
- The player serves a watermarked 720 × 1280 preview. The full local master remains 1080 × 1920. Changing preview settings in Studio hides the stale download action.
- Download controls show the per-file price. A locked button opens the plan comparison. Choosing a test plan never triggers an export on its own.
- When Dodo Payments is configured, each plan has a **Subscribe** button that opens the hosted checkout, and **Manage billing** opens Dodo's customer portal. Otherwise checkout is unavailable. The regular app cannot simulate a payment. Only an explicitly enabled offline test instance offers test months.

## Charge and refund rules

1. Validate the request before charging. A lesson uses a private reservation until its debit is confirmed. Studio uses the run ID for its debit. Retries of the same accepted start share that debit.
2. Credit back a failed idea or a lesson stopped while queued. Stopping after work starts, deleting a completed video and discarding a draft do not reverse an accepted start. Job failure refunds survive a temporary ledger outage in the local lesson queue. A failed Studio script is refunded. Asset and preview retries carry no separate debit.
3. Check identity, active paid period, balance, ownership and media availability on the server. Read the requested file and recheck the plan before charging. An unsuccessful source read or an insufficient balance produces no attachment.
4. Debit each newly requested export atomically. A repeated export request ID returns a conflict after the first success. Concurrent requests cannot overdraw the wallet. An interrupted response keeps the same request ID in the tab for retry. The server can confirm delivery to the HTTP response, but it cannot confirm that a device finished saving the file. Check the ledger before correcting a disputed download.
5. The seven-day library lifetime is separate from the paid month. Payment does not extend media retention. In connected mode lessons belong to the signed-in account in a separate accounts directory. Existing browser-only lessons stay in the original offline library. There is no automatic reassignment of older files.

## Payment integration boundary

- The price list is in [pricing.ts](../lib/billing/pricing.ts) and matches the shared catalog in [lib/payments](../lib/payments/README.md). The checkout endpoint cannot turn a client-provided success, invoice or amount into paid access: the webhook and the return page both read the payment back from Dodo.
- [subscription-periods.sql](../scripts/db/subscription-periods.sql) and [billing.sql](../scripts/db/billing.sql) are owner migrations, separate from startup. Only the `vidlash_billing` login (`BILLING_DATABASE_URL`) calls the private `record_paid_month` and `revoke_paid_month` functions; `vidlash_app` cannot.
- A live paid month records the Dodo payment ID as the invoice. Calling it twice for the same payment grants credits once. It rejects overlaps, unknown plans, mismatched amounts, non-USD charges and inactive periods. Renewals start on their billing date.
- Cancellation stops renewal and lets the paid month expire. A full refund or a lost dispute revokes the month and adds one compensating ledger entry. Test-mode payments never call these functions on Postgres.
- See [payments](payments.md) for settings, the Dodo dashboard setup and tests.

## Storage and operating costs

The regular local creator keeps media beneath the configured private data directory. A connected creator with a persistent account ledger uses the accounts subdirectory. The local library defaults to .vidlash. The live Studio code stores new authenticated masters under vidlash/masters on Cloudinary and keeps project assets under vidlash/projects. It proxies signed transformations and never sends the signed master URL to the player. Previous public Cloudinary media needs a separate migration or removal. There is no Cloudinary quota cap or automatic remote cleanup in this implementation.

Before enabling a high-volume paid launch, limit storage and delivery spend, and measure paid starts per successful export, failed jobs, Studio asset regenerations per idea, provider cost per exported minute, refunds and second-month renewals. Monthly plan prices describe revenue per paying customer. The initial $5 conversion has not been validated against actual costs or customer willingness to pay.

## Verification

- Run npm run verify for TypeScript, lint, offline job and ledger cases, build checks and the isolated release test. The release test provisions only temporary local data. It covers free playback, gated files, plan simulation, repeat requests, different users, and concurrent exports.
- For the automated desktop and mobile creator journeys run scripts/quality/test-journey.mjs against a disposable loopback instance with VIDLASH_LESSON_MODEL=off and VIDLASH_TEST_BILLING=1. Test balances are in memory and reset on restart. Keep simulation disabled in the regular app.
- Run `node scripts/db/test-subscription-periods.mjs` from the repository root with `@electric-sql/pglite` available through `NODE_PATH` for a disposable PostgreSQL rehearsal. Actual gateway settlement, a live identity flow and Cloudinary delivery still require staging verification.
