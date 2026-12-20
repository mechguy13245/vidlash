# Coordinated release continuation

The owner chose **keep the free plan** on 19 December 2026. Do not upgrade billing, move projects/accounts to bypass quotas, or repeatedly submit blocked deployments. The Gateleaf release coordinator owns one continuation for **20 December 2026 at 18:15 IST / 12:45 UTC**. This repository does not schedule a second continuation.

The complete Creator/teaching Studio source is merged into VidLash `main`, preserving pricing `102c76c`, Auth `0764119` and crawler `583a1b1`. Vercel rejected the first full-release commit, `c70e93f`, with "Deployment rate limited — retry in 24 hours." That attempt created no deployment. The previously verified production app remains the Auth/crawler release `583a1b1` until a full release is confirmed ready. Do not publish an older research commit from a failure email.

**20 December update.** `origin/main` is `8d2d114`, which was rate-limited and never deployed. The release now also includes the work prepared on 20 December. That work is not pushed: every push to `main` deploys production, and a branch push spends the same deployment quota. It lives on `research/educational-shorts` in `/Users/mymacs/arush/mukesh/vidlash` and fast-forwards `origin/main`. To find the prepared source:

1. Run `git rev-parse research/educational-shorts`.
2. Confirm that `git merge-base --is-ancestor origin/main research/educational-shorts` succeeds.

The separate, unpushed `payments/dodo-checkout` worktree branch is not part of this release. It starts from `8d2d114` and must be merged onto the new `main` afterwards.

## What the 20 December work adds

- **Human topics.**
  - More natural questions reach the human-topic path: relationship losses, and everyday wording without the topic word.
  - Investment or money-making offers with fraud warning signs get a plain warning, an independent check (regulator, FTC-style checks for recruiting offers) and room to say no kindly.
  - Scripts open with a hook, answer yes/no premises plainly and offer options. They describe feelings as common, not as instructions.
  - Questions about a message, card or voice note that VidLash cannot see get the material message.
  - Speech that overruns the length is re-recorded faster.
  - See [round 3](research/human-topics-implementation.md#round-3-20-december-2026).
- **First use.** The [usability findings](research/usability-test-2026-12-20.md#implemented-20-december-2026) are implemented:
  - a promise line and a "what you get" strip;
  - wait-screen steps;
  - a refund note;
  - "AI-written — review before sharing";
  - retention copy on finished videos;
  - a footer and a public `/pricing` page;
  - Open Graph and X cards, a manifest and an apple touch icon;
  - one "VidLash · …" title format;
  - a consistent Advanced Studio.
- **Prices.** A caption-style-only version costs 5 credits; `/api/plans` reports `costs.style: 5`. Everything else is unchanged: $99 / $499 / $999, 30 credits per idea or new version, 20 per MP4, 1 per text export and 30 welcome credits.
- **Rendering.**
  - Pop and Marker captions keep negations and conditions with the words they govern.
  - Diagrams number only ordered steps.
  - The watermarked preview is 720 × 1280. That needs the new renderer snapshot below.
- **No migration.** No database migration, Inngest function or environment-variable name changed. The only configuration change is the renderer snapshot.

Evidence from 20 December:

- **Release candidate `2e3a61f`.** The authoring and renderer changes were frozen there. The demo gallery follow-up below changes only public media and page presentation.
  - Passed: `npm test`, `npm run test:release`, lint, TypeScript, and the offline production build with its privacy check (41 traces).
  - Passed on that build: the watch (1280 and 320 px), home (1280 and 375 px), crawler, Studio and journey (1280 and 360 px) browser checks.
  - `npm run test:render` passed on `2e82541`. No rendering, caption or speech code has changed since.
- A new renderer snapshot was prepared from the accepted one at `51a3d1c`. It passed the runtime checks and the full cloud render acceptance: original and Classic renders, private Blob, full decode, caption soundtrack reuse and verified cleanup. The record is private, at `.vidlash/acceptance/2026-12-20-renderer/renderer-acceptance.json` (worker `597b6818…`).
- Later commits changed only lesson authoring, routing and messages; no rendering, caption, speech or storage code changed. Two worker builds were compared, one from `51a3d1c` and one from the release candidate, built the same way. They differ in two places, neither of which the renderer uses:
  - the missing-material message;
  - two unused routing declarations (a string and a regular expression) that the bundler keeps because constructing a `RegExp` might have side effects.

  The accepted worker also matches the `51a3d1c` build byte for byte once file-path comments are normalized. The accepted snapshot therefore stays valid for this release, and no new cloud preparation is needed.

**Writer credit.** Production's hosted writer stays direct Anthropic (`lessonWriter: "claude"`). The owner will add Anthropic credits later and asked that nothing spend them on 20 December. All evaluations on 20 December ran on AWS Bedrock. While the Anthropic balance is empty, two things fail on production and are refunded automatically:

- custom questions, and change requests that need new writing;
- Studio scripts.

These keep working without the writer:

- examples and library questions;
- pasted scripts;
- caption-style versions;
- exports.

## VidLash demo gallery

The homepage shows nine exported VidLash examples. Sign-up and sign-in feature the pizza and daytime Moon lessons. The five new clips are the public-safe outputs from the 19 December acceptance run (pizza, daytime Moon, Spanish buoyancy, revised condensation, and AI), copied as 720 × 1280 H.264 MP4s with their original AAC soundtracks. The deployment serves them from `public/lesson-previews`. The Cloudinary links remain under “Video format references” and are fetched only when opened.

Desktop and phone browser checks passed on the homepage and both auth pages using local fixture configuration. All nine assets passed a full decode and a 7,556-frame caption margin check. No new video generation, media provider calls, or renderer snapshot changes are needed.

After the scheduled deployment, open the homepage and sign-up page as a guest. Check that each displays “Made with VidLash,” that the pizza clip plays and that “Video format references” still lists the legacy clips. Check that the public MP4 supports a range request. These checks use only existing static media.

## Prepared infrastructure and evidence

- The scoped lesson and paid-period migrations are applied. Runtime table, sequence, schema and column privileges passed the restricted-role audit. The deployed configuration uses the restricted application login; migration credentials stay local.
- Production and preview contain the 19 December accepted renderer snapshot (step 2 below switches it), hosted writer opt-in, teaching Studio flags, private Blob and production Inngest settings. Provider credentials remain secret. Vercel pulls replace Secret values with `[SENSITIVE]`; that placeholder is not the deployed value. Resolve a local build's placeholders only from the known private configuration, and never commit the resolved file.
- The cloud snapshot passed English/Spanish speech, complete video decode, preview creation and exact narration reuse. The separate hosted writer produced a custom FIFO queue lesson with five generated scenes.
- The separate cloud renderer/private Blob integration also passed original and Classic renders, GET/HEAD/Range, unauthorized denial, full decoding, exact AAC/timeline reuse and verified cleanup of both Sandboxes and prefixes. Largest master was 3,231,583 bytes; large hosted downloads still require their own acceptance.
- Local TypeScript, lint, Auth, PostgreSQL, teaching Studio, renderer, export and HTTP release checks passed. A local `vercel build --prod` produced function artifacts; all generated duration values satisfy the 300-second Hobby bound.
- Real Google and actually delivered email sign-in, reload persistence and bidirectional application-local sign-out passed before this release. VidLash keeps email sign-in. SealByte's Google-only allowlist is separate.

Private evidence is under `.vidlash/acceptance/2026-12-19-auth-final/`. Failed attempts are retained separately. Component evidence must not be described as hosted application acceptance.

## Publish once after the quota reset

1. Confirm the coordinator has released the deployment window. Read the current production deployment and Git status first; reuse an existing deployment of the exact prepared commit if one exists.
2. With the coordinator's go-ahead, set `VIDLASH_LESSON_SANDBOX_SNAPSHOT_ID` for Production and Preview to the 20 December snapshot in the private renderer record above. Do this before the push so the single deployment uses it. Never write the ID into the repository. The 19 December snapshot also works with this app, but it keeps the old caption breaks, has no speech fitting and makes 360 × 640 previews.
3. Publish from `/Users/mymacs/arush/mukesh/vidlash` with `git push origin research/educational-shorts:main`. This is a fast-forward; never force it. Push only `main`, because that push is the one production deployment through the existing VidLash Vercel project's Git source. If the quota is still exhausted, keep the explicit blocker and coordinate the next window instead of retrying in a loop. Do not treat a queued build as published. Afterwards, fast-forward the clean production checkout `/private/tmp/vidlash-auth-production-20261219` from `origin/main`, keeping its tree clean.
4. Confirm **READY**, the exact main SHA and the `app.vidlash.si` alias.
   - Check public `/api/health` for connected Postgres, private Blob, teaching Studio, system speech, cloud Inngest and `lessonWriter: "claude"`.
   - Check `/api/plans` for 30 welcome credits, 30 per idea, 5 per style version, 20 per MP4, 1 per text export, Starter at $99 for 990 credits, and disabled payment collection.
   - Open `/pricing`, `/opengraph-image`, `/twitter-image`, `/manifest.webmanifest` and `/apple-icon`. Confirm that the home page's `og:image` points at `https://app.vidlash.si`.
5. Synchronize production Inngest with `PUT /api/inngest`. Verify `lesson-generation`, `lesson-maintenance` and `teaching-studio` registration and real signed invocations. Do not synchronize a preview URL over production.

## Run hosted acceptance and clean up

The ignored helper creates two new reserved-domain QA identities with no outbound mail. It journals mutations and uses only those identities for Creator, teaching Studio, a synthetic paid-period fixture, credit accounting, private playback, ownership and exports. No real customer payment is collected.

From the active repository:

```sh
node --import tsx .vidlash/acceptance/2026-12-19-auth-final/hosted-acceptance.ts init
node --import tsx .vidlash/acceptance/2026-12-19-auth-final/hosted-acceptance.ts test
node --import tsx .vidlash/acceptance/2026-12-19-auth-final/hosted-acceptance.ts cleanup
```

**On 20 December, run it without the paid writer.** The helper now expects the 5-credit style version. It also stops before the Studio custom-topic stage, the only stage that calls the production writer and spends Anthropic credits, unless `VIDLASH_ACCEPTANCE_WRITER_SPEND=approved` is set. Do not set it today.

Run `init`, then `test`. `test` should pass these stages:

- the sample question;
- the paid-period fixture and the replay check;
- the 5-credit Classic version with its narration and timing reused;
- private playback;
- MP4, transcript and WebVTT exports.

It should then stop at `studio_script_start` with `writer_spend_not_approved`. Run `cleanup` next. Report the result as partial hosted acceptance. Studio writing and rendering, the third master video, the export-size measurement and the final ledger totals are not yet covered.

After the owner adds credits and approves the spend:

1. Move the completed private state and evidence files aside, keeping them.
2. Run a fresh `init`, `test` and `cleanup` with the variable set.

Run cleanup after failure as well as success. Preserve private state until cleanup is confirmed. A complete run must show completed acceptance and cleanup, three decoded master videos, identical original/revision AAC, correct ledger totals and isolated owners. Inspect exact MP4 sizes: if `largeExportCovered` is false, a separately journaled, owner-scoped export above 4,500,000 bytes is still required to establish large hosted download behavior. Never claim that a small export proves it.

Cleanup records the attempt IDs visible while polling. The current attempt table has no owner/job foreign key, so a very fast failed retry that disappears between polls cannot be attributed afterward by this helper. Do not delete unknown attempts. Confirm the durable maintenance queue and owned Blob prefix cleanup; report any remaining owned artifact explicitly.

Run the hosted crawler suite and focused Auth checks against the final release. Any browser work must use existing background tabs without activation, focus changes, relaunch or new foreground windows. Actual payment collection remains intentionally disabled. Supabase's default SMTP restrictions remain a delivery-capacity limitation; the successful delivered-email test does not establish unrestricted customer email delivery.

Record the final deployed SHA, READY time, production Inngest registration and hosted acceptance/cleanup in `docs/runtime-deployment.md`, then send the exact result to the coordinating release, pricing and Auth owners.
