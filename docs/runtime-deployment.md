# Runtime deployment

The connected Creator and teaching Studio run on Vercel with durable lesson state in Supabase Postgres, private artifacts in Vercel Blob, and Inngest orchestration. A prepared Sandbox snapshot contains the existing teaching renderer, FFmpeg/FFprobe, Sharp, fonts and system speech. The offline application retains its SQLite library, private local files and local worker.

This guide describes the implementation and the release evidence recorded on 19 December 2026. The cloud teaching snapshot passed its media acceptance checks. Full hosted application acceptance and publication are recorded separately below. The source release reached `main`, but Vercel rejected its deployment on 19 December with "Deployment rate limited — retry in 24 hours." The owner chose to keep the free plan and wait for the coordinated 20 December release window; the full Creator/Studio release is not yet live.

## Runtime responsibilities

| Component | Responsibility |
| --- | --- |
| Next.js on Vercel | Authenticate requests, check ownership and billing, admit jobs, serve authorized private playback and exports. |
| Supabase Postgres | Store account lesson jobs, FIFO admission records, fenced render attempts and cleanup retries in the `vidlash` schema. Existing Studio projects, runs and credit ledger remain in their established tables. |
| Inngest | Run the hosted writer and teaching Studio workflow, start and poll detached render attempts, and run recovery and retention maintenance every 15 minutes. |
| Vercel Sandbox snapshot | Draw the teaching animations, record English/Spanish system speech, encode and probe the master, and build its watermarked preview. Its local files are disposable working files. |
| Private Vercel Blob | Keep the master, preview, poster, transcript, captions and owned voice cache under an immutable attempt prefix. The browser receives owner-authorized application responses rather than storage credentials or direct storage URLs. |
| Anthropic | Write custom lessons through the explicitly enabled hosted writer. Prepared lessons, supplied narration, validation and supported teaching diagrams remain part of the author pipeline. |

The teaching Studio script is charged through its existing run ledger. Its prepared video enters the shared lesson queue without another idea debit. The database commits a Creator idea debit and queued job together. Repeated accepted starts share their charge; failed jobs and queued cancellations use unique refunds. See the [credit policy](credits-and-plans.md) for export and cancellation rules.

## Configuration

Keep credentials in the deployment's private environment configuration. No credential, project identifier or snapshot identifier belongs in this document or the repository. Supply public Auth settings during the application build as well as at runtime.

| Environment names | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL` | Shared Auth connection and the exact VidLash application origin. |
| `DATABASE_URL` | Restricted `vidlash_app` connection to the intended Supabase project. Never use the owner connection for the application. |
| `VIDLASH_DATABASE_CA`, `VIDLASH_DATABASE_CA_FILE` | Inline CA for deployed runtime TLS, or a private local certificate path. The command-line runtime audit uses the file setting when a custom CA is needed. |
| `BLOB_READ_WRITE_TOKEN` | Access to the application's private Blob store. |
| `VIDLASH_LESSON_SANDBOX_SNAPSHOT_ID` | The accepted snapshot produced from the matching lesson worker bundle. |
| `VERCEL_OIDC_TOKEN` | Sandbox authentication supplied through Vercel's supported credential flow. Snapshot preparation also needs a valid authenticated Sandbox session. |
| `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY` | Production dispatch and verification. The production environment must not enable `INNGEST_DEV`. |
| `VIDLASH_STUDIO_ENGINE` | Select the teaching Studio engine for this deployment. |
| `ANTHROPIC_API_KEY`, `VIDLASH_AI_LIVE` | Hosted lesson writing credential and explicit live-inference opt-in. |
| `VIDLASH_MODEL_ALL`, `VIDLASH_MODEL_WRITER`, `VIDLASH_MODEL_JUDGE` | Optional model routing overrides. Select models available to the configured provider account. |
| `VIDLASH_OFFLINE`, `VIDLASH_AI_MOCK`, `VIDLASH_LESSON_MODEL` | Mode gates: offline/mock mode or disabling the lesson model prevents hosted writing. Keep them consistent with the connected deployment. |
| `VIDLASH_PAID_PERIODS` | Optional server access to independently provisioned, verified paid periods. Enabling it does not collect a payment or create an entitlement. |
| `DODO_PAYMENTS_*`, `PAYMENT_GATEWAYS`, `BILLING_DATABASE_URL` | Dodo Payments web checkout and the `vidlash_billing` database login. Without all of them checkout stays closed. See [payments](payments.md). |

The teaching snapshot provisions its own system voice and artwork renderer. It does not need ElevenLabs, fal or Cloudinary for these lesson artifacts. Their existing cloud-media Studio path has separate configuration and is not the teaching deployment described here. Keep test billing disabled in production. Real payment collection remains unavailable until its separate verified integration is implemented.

VidLash retains both Google and email sign-in. The Google-only request for SealByte does not disable VidLash email. Auth settings are shared infrastructure; preserve the agreed callback origins, session-local sign-out and [application boundaries](shared-supabase.md).

## Database rollout

Review and apply [lesson-jobs.sql](../scripts/db/lesson-jobs.sql) using an authorized owner session for the intended project. The SQL is scoped to the four new `vidlash` lesson tables, their RLS policies, explicit runtime grants and FIFO sequence. It runs transactionally and supports a repeated application. It does not change shared Auth settings or grant access to sibling applications.

Keep `VIDLASH_MIGRATION_DATABASE_URL` confined to authorized migration tooling. Do not provide it to Next.js or the deployed application. Do not replay the legacy Drizzle journal or use `npm run db:migrate` as a substitute for this scoped SQL against an already configured project. The paid-period migration is separate from the lesson migration.

After the owner migration, run the read-only audit with the restricted runtime connection:

```sh
node scripts/db/check.mjs
```

The audit checks the actual login, explicit table and sequence privileges, RLS, schema access and role separation. It must pass before accepting connected lesson work. Application ownership checks remain required because the server role is trusted across VidLash rows.

## Prepare the rendering snapshot

From the reviewed checkout, install the lockfile dependencies and build the worker locally:

```sh
npm ci
npm run lesson:bundle
```

This produces `build/lesson-sandbox/runner.mjs` and `manifest.json`. The manifest records the worker digest and exact installed versions of Sharp, the Remotion renderer and the Blob SDK. The bundler rejects private working-library or environment inputs. These outputs and setup logs are ignored by Git.

With authorized Sandbox credentials already supplied to the command, explicitly create and verify the cloud snapshot:

```sh
node --conditions=react-server --import tsx scripts/prepare-lesson-sandbox.ts --create
```

The preparation script verifies the bundle digest, installs the pinned worker dependencies, builds the pinned `espeak-ng` release, installs teaching fonts, and runs the worker's runtime checks. The checks exercise English and Spanish speech, complete video playback and exact audio reuse for a revision. It creates the production snapshot only after those checks pass. A failed media check may preserve a credential-free prepared runtime for 24 hours; its ignored `prepared-runtime.json` explicitly marks it as not production ready. `--create --from-snapshot <snapshotId>` reuses matching dependencies while uploading the current worker and rerunning every media check. Preparation logs are in the private ignored `build/lesson-sandbox/prepare.log`.

Record the returned snapshot identifier in `VIDLASH_LESSON_SANDBOX_SNAPSHOT_ID` through private deployment configuration, and retain its matching worker digest in the private release record. Rebuild and prepare a new snapshot whenever its renderer, speech installer, worker protocol or dependencies change. A normal application build does not refresh the snapshot. Snapshot preparation must contain no user library or render artifacts.

### Hosted narration

For Anthropic writing and fal narration on Creator, set `VIDLASH_LESSON_AI_LIVE=1`, `VIDLASH_HOSTED_NARRATION=1` and `VIDLASH_NARRATION_PROVIDER=fal`. Supply the server-side `ANTHROPIC_API_KEY` and `FAL_KEY` and keep the aligned renderer snapshot configured. fal records the full English script once, and the app stages the returned audio and native timing for each renderer scene. The existing English voice presets select Sarah or Liam by the lesson's tone. Spanish lessons use the renderer's existing Spanish voice.

For an account-scoped production acceptance run, set `VIDLASH_LESSON_WRITER_OWNER` to that account's Supabase user UUID. The account can use Anthropic and fal, with a two-request writing limit and no automatic retry of an ambiguous paid render. Other accounts can still use examples and supplied scripts with renderer speech during the rollout. Leave the site-wide inference switch off for this setup.

Set `SARVAM_API_KEY` and `ELEVENLABS_API_KEY` as sensitive, server-side Production variables. Set the matching verified snapshot before enabling `VIDLASH_HOSTED_NARRATION=1`. Enable Sarvam with `VIDLASH_SARVAM_APPROVED_US_ENGLISH=1` and configure the tested `VIDLASH_SARVAM_VOICE_US_EXPLAINER` and `VIDLASH_SARVAM_VOICE_US_DOCUMENTARY`. Tutor and story voices can be set separately. Offline mode skips hosted speech.

To add ElevenLabs to the live mix, verify model and voice access with the production account, configure `VIDLASH_ELEVENLABS_VOICE_US_TUTOR`, `VIDLASH_ELEVENLABS_VOICE_US_STORY` and `VIDLASH_ELEVENLABS_MODEL`, and enable `VIDLASH_ELEVENLABS_ENABLED=1` on the next deployment. English voices must pass the US pronunciation check. Spanish has a separate configuration and keeps the system Spanish voice when no provider voice is configured. Provider and voice selection details are in [hosted narration](research/hosted-narration.md).

After deployment, verify `/api/health` reports hosted voice for Teaching Studio. Run a lesson from a supplied script, verify spoken caption changes after a pause, create a caption revision, and check that the voice and all text tracks match the original. Confirm video and export playback, private access and failed-job refunds with test accounts. Turning off `VIDLASH_HOSTED_NARRATION` and redeploying restores system speech for new videos. Aligned revisions still require a worker that understands the timing artifact.

Private lesson downloads request identity encoding so the Blob response length and the stored file size agree. Blob can stream compressed JSON without a response length. The worker still verifies the complete byte count when it restores the original narration and timing.

Each render Sandbox has a bounded lifetime of 25 minutes. Inngest stores its handle and polls in short steps. A lost response during launch leaves a durable reservation; cleanup retains that attempt for up to the 35-minute uncertainty window before assuming an unknown Sandbox has expired.

Shutdown confirmation polls within one 30-second deadline because the provider may acknowledge a stop before the VM reaches its terminal state. A cleanup invocation processes at most two attempts so its stop and storage deadlines fit inside the 300-second function limit. Confirmed missing-Sandbox responses are recognized separately from permission, command/file and transport failures.

Exports validate the complete owned source before debiting. They retain at most a 512 KiB working buffer; larger media uses a private temporary descriptor and streams in 64 KiB chunks. On the production Linux runtime the temporary file is unlinked immediately, and completion, cancellation or errors close its descriptor. The export cap is 256 MiB. This preserves failure-before-debit checks without retaining an entire master in application memory.

## Deploy and verify

Run the appropriate local checks from the final source revision:

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

Use the normal Vercel source deployment and build process, or the configured Git deployment integration, with the reviewed commit and production settings. Confirm the deployment is ready, its application origin matches `NEXT_PUBLIC_SITE_URL`, and it uses the accepted snapshot. A successful build or a healthy configuration response alone does not verify generation.

Synchronize Inngest with a `PUT` request to the deployed `/api/inngest` route. Confirm registration of `lesson-generation`, `lesson-maintenance` and `teaching-studio`, including the maintenance schedule. Verify that signed production invocations reach the deployed handler. Event delivery and scheduled recovery both need to work before relying on durable processing.

### Shared execution budget

Production Creator and Studio check Inngest's current UTC month before accepting new work. The read uses the server signing key and never sends an event. Each warm process shares concurrent reads and reuses a result for one minute. A failed read can use the same month's last good result for up to ten minutes. Without a usable reading new starts pause before charging. Check the signing key and access to GET https://api.inngest.com/v2/account/usage if the server logs a capacity read failure.

Allow three executions per remaining VidLash quarter hour and two per remaining Siftwake hour. Keep 5% of the cap for jobs in progress, additional steps and delayed reporting. At a 50,000 cap this leaves 37,084 executions for new work at the start of a 31-day month. The estimate is recalculated with the latest usage. This is an admission check, not a global reservation. Retries, already running jobs, other apps and concurrent requests can still consume the buffer. Keep downloads, refunds and recovery running. Review the allowance when either schedule or step count changes.

The independent macOS operator monitor runs hourly as `si.vidlash.inngest-usage`. It reads only the account usage endpoint and sends local notifications on crossing 50%, 70%, 85%, the reserve or the full limit, when capacity returns, and on two successive failed checks. The Mac must be logged in with notifications enabled. The agent uses a private installed copy of `scripts/monitor-inngest.mjs` and `lib/inngest/usage.ts` under `~/.config/vidlash/usage-monitor`. Refresh both copies when the budget policy changes. The Node 22.23+ invocation takes an existing private production env file path and a writable state JSON path. Never put a key in the LaunchAgent. Inspect `usage.json` for the last check and `launchctl print gui/$(id -u)/si.vidlash.inngest-usage` for service status. Verify January rollover from the usage response and actual successful recovery runs before assuming service resumed.

Hosted acceptance must establish these behaviors using disposable public-content fixtures:

1. A Creator lesson and a full teaching Studio script/assets/video journey complete with one intended start charge. A custom topic uses the hosted writer; a supplied script retains its words.
2. The library and playable preview survive reloads and requests handled by different function instances. Full decode verifies the hosted master, speech, captions, dimensions and timing.
3. Caption and drawing revisions preserve the expected audio and timeline. Ownership checks prevent another account from reading a job or artifact.
4. Playback supports `HEAD` and byte ranges, exposes only the watermarked preview, and streams a realistic full-size artifact through the deployed route. Unentitled exports fail without a debit. Existing paid export tests do not imply that live payments are enabled.
5. Cancellation revokes access and prevents a late worker from publishing. Failed work, retries and concurrent requests preserve the ledger. Cleanup stops a renderer before deleting its prefix and retries provider failures.
6. Maintenance resumes queued or interrupted work without a page visit and removes expired artifacts. Recheck Google/email login, reload persistence, session-local sign-out and the hosted crawler suite on the final release.

Record the final commit, deployment time, snapshot/bundle match, Inngest sync result and hosted acceptance evidence before marking the release complete.

## Retention and recovery

Account library access expires seven days after job creation, independently of the paid period. The private voice cache follows the same artifact lifecycle. Deletion immediately revokes application access; scheduled cleanup then stops any active renderer and deletes the entire recorded attempt prefix, including uploads made before publication. Physical removal can lag during a provider outage and remains queued for retry. This is not a promise that all copies disappear at the exact expiry instant. Downloads and backups have separate retention responsibilities.

The database permits two render attempts, each with its own immutable prefix. An expired lease cannot publish over a replacement. Cleanup uses expiring claims and capped retry delays; a cancelled or stalled Sandbox holds the render slot until it is confirmed stopped or its unknown lifetime has elapsed. Preserve attempt and cleanup records during recovery. Do not repair a stalled deployment by directing its database or artifact library into function-local storage.

Offline libraries remain local and are not automatically assigned to an account. Their existing SQLite backup and local-worker recovery procedures still apply. Connected rollback must preserve the scoped database and private artifacts, use an application revision compatible with their schema, and restore the matching accepted snapshot before admitting work.

## Release evidence recorded on 19 December 2026

| Check | Recorded result |
| --- | --- |
| Scoped lesson migration and restricted-role audit | Applied and passed at 12:27 UTC; the runtime connection check also passed. |
| Paid-period migration | Applied separately; column-level runtime grants and the restricted-role audit passed. No customer payment was collected. |
| Private Blob access | Authorized put, get and delete checks passed. |
| Sandbox authentication | Passed with the project OIDC credential. |
| Hosted Anthropic completion | Passed, including a nonprepared FIFO queue lesson with five generated scenes. This does not independently verify arbitrary generated claims. |
| Production Auth | The Auth coordinator reported Google and actually delivered email flows, reload persistence, independent sessions and local sign-out in both directions passed. Test sessions were signed out; existing accounts and Gmail content were preserved. |
| Crawler publication | Production `main` commit `583a1b1` was already verified with the hosted Googlebot HTTP suite. |
| Local Vercel production build | Passed. Generated lesson, export and Inngest functions have `maxDuration: 300` and response streaming enabled; all 78 generated function configurations satisfy the Hobby duration bound. |
| Cloud renderer/private Blob integration | Passed for a five-scene, 30.3-second custom lesson and its Classic revision: private GET/HEAD/Range, unauthorized denial, four full master/preview decodes, identical AAC/VTT/transcript/timing and changed caption video. Both Sandboxes stopped and both owned prefixes were deleted. Largest master was 3,231,583 bytes, so this does not establish large hosted export acceptance. |
| Teaching snapshot | Passed English/Spanish speech, complete video decode, watermarked preview rendering and exact revision narration reuse. Configured for production and preview. |
| Full connected release commit and deployment | Merged and pushed to `main`. Deployment of `c70e93f` was rejected by the team daily quota; no full-release deployment was created. Owner chose the free plan and the coordinated 20 December retry. |
| Production Inngest synchronization | Pending verification for the full connected release. |
| Hosted Creator and teaching Studio acceptance | Pending recorded results against the full connected release. |

Use the [coordinated release continuation](release-continuation-2026-12-20.md) for publication and acceptance after the quota reset.

The local UX and media evidence remains in the [verification record](research/ux-fixes-verification.md). Custom art coverage, independent verification of arbitrary claims, physical-phone and screen-reader behavior, and actual learner comprehension remain separate limits; passing infrastructure tests does not resolve them.
