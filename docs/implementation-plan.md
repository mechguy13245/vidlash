# VidLash engineering backlog

[Start with the current fix and verification record](research/ux-fixes-verification.md). This is a historical proposal, retained for context and regression ideas; unchecked boxes are not a current status list. The [credit policy](credits-and-plans.md) now requires a paid plan for exports. The [product plan](product-plan.md) records the separate learner research still needed.

## Implementation decisions

The free creator now has its own local writer, SQLite queue, system narration and diagram renderer. The existing studio uses that renderer in local mode. Connected Inngest jobs remain a separate option. See [current architecture](backend.md) and [test evidence](verification.md). The checklist below records the original engineering proposals. An unchecked item may have been superseded by a different approach. Consult the verification record for current limitations.

## 1. Make development safe by default

First change set. Complete before launching the app, worker, script runner or a generation test.

- [ ] Add a server-only execution policy shared by Next, Inngest and CLI entry points. Default development and tests to offline. Keep VIDLASH_AI_MOCK=1 as a hard override. A key, model selection or retry must never enable live inference. Require an explicit live setting for any future real calls. In production reject an incomplete configuration before charging instead of returning a mock video. Document deployment requirements before rollout.
- [x] In lib/ai/claude.ts guard both structured calls and web research before constructing the SDK client. Cover scene rewrites, retries and any separate model adapters. Keep model routing independent from permission to spend.
- [ ] Add proposed commands npm run dev:offline, npm run test:offline and npm run try:video:offline. Start with an allowlist of local settings, no inherited credentials, no live dotenv loading and no remote database. Enforce the policy after framework env loading too. Disable external telemetry and cloud jobs. Use local Postgres, local auth and local Inngest with isolated test users.
- [ ] Override fal, ElevenLabs, Cloudinary, Blob and Sandbox independently of key presence. Use local files and bundled fonts. Reject non-loopback requests from test processes and the render browser. Fail on an attempted external call even if a fallback catches it.
- [ ] Add a visible “Offline demo” badge and a startup summary of modes without secrets. Separate demo assets, balances and run IDs from production. Update docs/ai-setup.md and docs/backend.md with the safe commands and remove stale ledger guidance.

**Pass** — With absent keys, then fake keys and a live-looking model name, run script, research, rewrite, assets and render tests. Assert zero SDK calls, zero external requests, zero provider charges and no writes outside test storage. Test that a misconfigured production run fails before debit. Never use the real key as a test input.

## 2. Validate the script that actually ships

Depends on 1. Use deterministic fixtures throughout.

- [x] In lib/inngest/functions.ts run lintScript on verified.script with sceneBudgets and facts immediately after verifyClaims. Share this helper with scripts/try-script-pipeline.ts. Replace checked.issues in the final output with the final issues.
- [ ] Validate unique scene IDs, nonempty dialogue, duration budgets and supported claim references. Reject malformed output before storyboarding. Show correctable warnings beside the affected lines with a word count and target. Recheck edits locally. Block asset generation for unresolved blocking errors on both client and server. Do not automatically call a model to repair issues.
- [x] Confirm a one-to-one mapping between script and storyboard scenes before combining them. Match by ID where available. Reject missing, duplicate or extra rows. Persist the same script revision that the UI displays.
- [ ] Add fixtures for clean 30 s and 60 s scripts, a verification rewrite that exceeds budget, a rewrite that fixes an earlier warning, an unsupported numerical claim and a reordered storyboard. Include the prior molecule-size example as a manually reviewed regression case. Structural lint cannot establish scientific accuracy.

**Pass** — A rewrite cannot leave obsolete warnings or hide new ones. A malformed board cannot attach the wrong image to a line. No extra model round trips.

## 3. Produce the first local MP4

Depends on 1. Build the renderer fixture independently of 2, then connect both.

- [ ] Create a versioned fixture for “Why do we see lightning before we hear thunder?” with six original local illustrations, six local speech clips, word timestamps, pauses and emphasis. Use recorded or installed offline speech. Add a short silent fixture for fallback testing. No external asset URLs.
- [ ] In lib/media/storage.ts add a local output adapter for images, audio and MP4 blobs. The current no-Cloudinary fallback throws on video blobs. Serve only owned artifacts from a dedicated ignored directory via local URLs. Keep completed downloads available after refresh.
- [ ] Extract shared asset assembly and ExplainerProps construction from the jobs. Pass the same inputs through the proposed CLI and app. In lib/media/render.ts force local Remotion offline. Preflight installed browser, codecs, fonts and writable output. Report missing dependencies without downloading them during tests.
- [ ] Write a run manifest with fixture version, scene IDs, frame counts, timings, audio presence, asset reuse, test debits, elapsed time and output path. Exclude tokens and signed URLs.
- [ ] Probe the MP4 for 1080×1920, 30 fps, playable video and audible narration. Compare duration to totalFrames / FPS within one frame for the video stream. Check the first and last frames, each cut, highlighted words, pauses, long captions, all three caption styles and the final spoken word. Tune the 60 s fixture to within two seconds of target.

**Pass** — Repeat twice from a clean test directory. Both outputs play, have identical expected frame counts and contain no missing media. A silent fixture must never pass the narrated test.

## 4. Exercise the actual studio and worker

Depends on 2 and 3. Keep the CLI as a diagnostic, not the release test.

- [ ] Drive the local UI through sign-in, topic, script, edit, character, Generate assets, frame review, Make my video and download. Trace each API request to the run, Inngest stage, stored output and ledger entry. Reload during each job and after completion. Resume polling the existing run without submitting again.
- [ ] Persist the current revision, selected character, latest completed assets and render references. Ignore late results from older revisions. Show pending, failed, retryable and complete states. Disable duplicate clicks and explain why a render is blocked.
- [x] In lib/canvas/assets.ts key voice by effective voice, speed, voice tag and dialogue. Key image by effective prompt, character reference and image settings. Exclude unrelated caption or timing fields. Version the keys and test migration of older projects. Use identical calculations in the canvas and both API routes.
- [x] In app/api/videos/route.ts validate the current character and revision against the selected assets. The route currently derives the character from the old run. Reject mismatches before charging. Reject duplicate scene IDs and foreign project references.
- [ ] Display the server-calculated cost before submission. If the quote changes, refresh it before spending. Keep the previous successful image visible until a remake succeeds.

### Acceptance matrix

Use independent tests starting with six completed scenes unless specified. Amounts are simulated product credits, never API spend.

| Action | Expected work | Debit |
|---|---|---:|
| New script, six voices and images, first render | 12 + 12 + 1, welcome balance goes from 50 to 25 | 25 |
| Reopen or refresh | No new job | 0 |
| Generate unchanged assets | Reuse all, no provider work | 0 |
| Edit dialogue only, same visual | One voice and its timestamps | 1 |
| Remake one image | One image, preserve audio and other scenes | 1 |
| Change caption style and render | Reuse all assets, new MP4 | 1 |
| Change character and fixed voice across six scenes | Six images and six voices | 12 |
| Render stale assets | 409, prompt to update | 0 |
| Insufficient credits | 402, no dispatch | 0 |
| Failed charged job, repeated failure event | Exactly one refund | 0 net |

**Pass** — Run the matrix against local routes and workers. Verify stored asset identities, job counts and ledger deltas, not only the displayed balance.

## 5. Make failures recoverable

Depends on 4. Required before external testing.

- [ ] Add a request idempotency key scoped to user, project and action. Reuse it on transport retries. Distinguish an intentional second remake. Test simultaneous submissions with the same key and competing debits near zero balance.
- [ ] Inject queue failure, provider timeout, missing audio, broken image, render crash, upload failure and worker restart. Bound retries, preserve successful steps, reconcile stuck debits and refund once on terminal failure. Verify a late completion cannot overwrite a refunded run.
- [ ] Test two owners across projects, runs, previous assets and downloads. Add per-user concurrency and rate limits, input size limits and cleanup of temporary files. Keep logs free of credentials and private media.
- [ ] Add a repeatable offline test suite to CI with typecheck, lint, fixture tests, route tests and one short render. Save the full 60 s run for release verification. Record failures and reproduction steps in a test report.

**Pass** — No duplicate debits, lost completed projects, cross-user reads or indefinitely pending jobs in the failure suite.

## 6. Prepare launch without spending

- [ ] Build a small reviewed evaluation set spanning science, history and everyday topics at both durations. Score hook clarity, claim support, pronunciation, visual match, caption readability and pacing. Record which checks require human review. Offline examples validate behavior only.
- [ ] Resolve prepaid packs versus monthly subscriptions before enabling checkout. Recommended starting point is prepaid because the app already has a ledger and purchase records. Confirm amounts separately. Align studio, landing page, FAQ, terms and refund copy. Replace the flagged third-party character preview with original material.
- [ ] Implement a fake checkout adapter first. Test pending, confirmed, expired, underpaid, duplicate and out-of-order events. Grant only once after server verification of order, amount and currency. Never credit a browser redirect. Keep real checkout disabled.
- [ ] Prepare a release checklist with environment validation, migrations, rollback, failed-run monitoring, storage cleanup and a cost worksheet separating script, voice, image, render, storage and retries.

## Separate approval required for paid validation

Outside this implementation plan. Do not run automatically when keys become available.

1. With separate media approval and a spend ceiling, reuse the reviewed script fixture for one real voice and image run. Keep Anthropic blocked. Measure consistency, timings and actual cost.
2. With cloud approval, reuse those assets for one staging Sandbox render and verify download, cleanup and latency. Do not regenerate the script.
3. Only with explicit Anthropic approval and a defined budget, evaluate live scripts against the reviewed examples. Keep retries bounded and record usage. Decide on production models from measured results.
4. After pricing and provider decisions, verify payment integration in the provider test environment before enabling purchases.

**Release decision** — Offline success proves the workflow. Public release still requires evidence for live generation quality, actual cost, deployment reliability and payment reconciliation.
