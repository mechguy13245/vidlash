# Coordinated release continuation

The owner chose **keep the free plan** on 19 December 2026. Do not upgrade billing, move projects/accounts to bypass quotas, or repeatedly submit blocked deployments. The Gateleaf release coordinator owns one continuation for **20 December 2026 at 18:15 IST / 12:45 UTC**. This repository does not schedule a second continuation.

The complete Creator/teaching Studio source is merged into VidLash `main`, preserving pricing `102c76c`, Auth `0764119` and crawler `583a1b1`. Vercel rejected the first full-release commit, `c70e93f`, with "Deployment rate limited — retry in 24 hours." That attempt created no deployment. The previously verified production app remains the Auth/crawler release `583a1b1` until a full release is confirmed ready. Resolve the final prepared source using `git rev-parse origin/main`; do not publish an older research commit from a failure email.

## Prepared infrastructure and evidence

- The scoped lesson and paid-period migrations are applied. Runtime table, sequence, schema and column privileges passed the restricted-role audit. The deployed configuration uses the restricted application login; migration credentials stay local.
- Production and preview contain the accepted renderer snapshot, hosted writer opt-in, teaching Studio flags, private Blob and production Inngest settings. Provider credentials remain secret. Vercel pulls replace Secret values with `[SENSITIVE]`; that placeholder is not the deployed value. Resolve a local build's placeholders only from the known private configuration, and never commit the resolved file.
- The cloud snapshot passed English/Spanish speech, complete video decode, preview creation and exact narration reuse. The separate hosted writer produced a custom FIFO queue lesson with five generated scenes.
- The separate cloud renderer/private Blob integration also passed original and Classic renders, GET/HEAD/Range, unauthorized denial, full decoding, exact AAC/timeline reuse and verified cleanup of both Sandboxes and prefixes. Largest master was 3,231,583 bytes; large hosted downloads still require their own acceptance.
- Local TypeScript, lint, Auth, PostgreSQL, teaching Studio, renderer, export and HTTP release checks passed. A local `vercel build --prod` produced function artifacts; all generated duration values satisfy the 300-second Hobby bound.
- Real Google and actually delivered email sign-in, reload persistence and bidirectional application-local sign-out passed before this release. VidLash keeps email sign-in. SealByte's Google-only allowlist is separate.

Private evidence is under `.vidlash/acceptance/2026-12-19-auth-final/`. Failed attempts are retained separately. Component evidence must not be described as hosted application acceptance.

## Publish once after the quota reset

1. Confirm the coordinator has released the deployment window. Read the current production deployment and Git status first; reuse an existing deployment of the exact prepared `main` commit if one exists.
2. Use the existing VidLash Vercel project and its GitHub `main` source. The clean production checkout is `/private/tmp/vidlash-auth-production-20261219`; the active source and private acceptance helpers are in `/Users/mymacs/arush/mukesh/vidlash`. Update the production checkout by normal fast-forward from `origin/main`, preserving a clean tree.
3. If a deployment is needed, submit one normal production deployment. If the quota is still exhausted, retain the explicit blocker and coordinate the next window instead of retrying in a loop. Do not treat a queued build as published.
4. Confirm **READY**, the exact main SHA and the `app.vidlash.si` alias. Check public `/api/health` for connected Postgres, private Blob, teaching Studio, system speech and cloud Inngest. Check `/api/plans` for the agreed prices and disabled payment collection.
5. Synchronize production Inngest with `PUT /api/inngest`. Verify `lesson-generation`, `lesson-maintenance` and `teaching-studio` registration and real signed invocations. Do not synchronize a preview URL over production.

## Run hosted acceptance and clean up

The ignored helper creates two new reserved-domain QA identities with no outbound mail. It journals mutations and uses only those identities for Creator, teaching Studio, a synthetic paid-period fixture, credit accounting, private playback, ownership and exports. No real customer payment is collected.

From the active repository:

```sh
node --import tsx .vidlash/acceptance/2026-12-19-auth-final/hosted-acceptance.ts init
node --import tsx .vidlash/acceptance/2026-12-19-auth-final/hosted-acceptance.ts test
node --import tsx .vidlash/acceptance/2026-12-19-auth-final/hosted-acceptance.ts cleanup
```

Run cleanup after failure as well as success. Preserve private state until cleanup is confirmed. The evidence must show completed acceptance and cleanup, three decoded master videos, identical original/revision AAC, correct ledger totals and isolated owners. Inspect exact MP4 sizes: if `largeExportCovered` is false, a separately journaled, owner-scoped export above 4,500,000 bytes is still required to establish large hosted download behavior. Never claim that a small export proves it.

Cleanup records the attempt IDs visible while polling. The current attempt table has no owner/job foreign key, so a very fast failed retry that disappears between polls cannot be attributed afterward by this helper. Do not delete unknown attempts. Confirm the durable maintenance queue and owned Blob prefix cleanup; report any remaining owned artifact explicitly.

Run the hosted crawler suite and focused Auth checks against the final release. Any browser work must use existing background tabs without activation, focus changes, relaunch or new foreground windows. Actual payment collection remains intentionally disabled. Supabase's default SMTP restrictions remain a delivery-capacity limitation; the successful delivered-email test does not establish unrestricted customer email delivery.

Record the final deployed SHA, READY time, production Inngest registration and hosted acceptance/cleanup in `docs/runtime-deployment.md`, then send the exact result to the coordinating release, pricing and Auth owners.
