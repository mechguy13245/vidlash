# VidLash • From a question to a lesson someone understands

Local implementation and validation are underway. See the [verification record](verification.md) for evidence by step and the [pilot protocol](pilot.md) for the human evaluation still required.

**The promise** — Type what you want to understand or teach. Get a playable, accurate video that explains it at the right level. Download it or change it in plain language.

Start with one prompt, one action and sensible defaults. Try “Why does metal feel colder than wood in the same room? Explain it to a ten-year-old.” A good result shows two objects at the same temperature, illustrates faster heat transfer from the hand into metal and leaves the viewer able to predict what a tile floor will feel like. A polished montage that teaches the wrong idea fails.

Treat the existing canvas as an optional editor candidate. Test whether people need it. Do not require a character, script approval, asset grid, account or payment before someone can try a free example. Disclose any cost and account requirement before a real job. Start testing with short English videos. Record unsupported requests and use demand to prioritize languages, lengths and formats.

## How we will work after every step

1. Write the user task, likely failure and pass threshold before implementation. Capture the current behavior and build ID. Change one user-visible outcome at a time.
2. Run all four checks in the step below. Repeat prior automated tests and the full prompt-to-play smoke test once available. Check desktop and narrow mobile, keyboard navigation, focus, screen-reader labels, contrast, zoom, slow connections, empty states and errors. Capture screenshots and a redacted request-to-result trace.
3. Observe five target users per formative round, including newcomers. Rotate learners, teachers and creators. Include people who use assistive technology. Give a goal without naming controls. Ask “What did you expect?” and “What would you change?” Record first attempt, time, errors and help needed. Obtain consent before recording. A team walkthrough is a rehearsal. It cannot pass the real-user check.
4. Report **pass / fail / blocked / untested** for each check. Default gate is all required technical checks passing, at least 4 of 5 completing unaided, and no unresolved blocker involving accuracy, accessibility of the core task, privacy, lost work or surprise charges. Five observations identify friction and do not establish market demand.
5. If a gate fails, reproduce, fix, add a regression case and repeat the failed task with fresh participants. Keep missing evidence open. Share the scorecard before advancing. Independent preparation can continue while sessions are pending.

**Spend boundary** — No Anthropic API calls or paid generation during this plan without separate explicit approval. Use a local test database, isolated workers, local media, recorded fixtures and a real local renderer. Label sample results clearly. Never pass off a matched sample as arbitrary prompt generation. Test unseen prompts with a suitable installed local model if available. Otherwise mark live generation and quality gates blocked. No real checkout or production deployment during validation.

## 1. Establish a baseline and a safe test environment

- **Build** — Make offline mode the default for development. Block external calls from app, worker, SDK, research, renderer and CLI even with fake credentials present. Prepare a repeatable sample, test accounts and a clean reset. Record prompt submitted, job started, playable, downloaded, retried and failed events without raw prompt text.
- **UI** — Show demo status and distinguish sample content from a generated result. Check the current entry screen on phone and desktop.
- **Backend** — Exercise missing and dummy keys, retries and failure paths. Assert zero outbound provider attempts, zero real debits and no production writes. Verify the test harness catches a deliberately blocked request.
- **UX** — Count decisions, time and dead ends from arrival to first playable example.
- **Users** — Ask five newcomers to make a lesson using the existing experience. Observe where they stop and what they believe was generated.
- **Exit** — Record all five baseline outcomes, even failures. This diagnostic step is exempt from the completion threshold. Isolation must pass before running jobs.

## 2. Make the first screen understandable

- **Build** — Prototype a single prompt field, editable examples and “Make video”. Infer audience and length when omitted. Put settings behind an optional control. Compare against the current studio entry with equivalent samples.
- **UI** — Test typing, pasting, clearing, long input, mobile keyboard, Enter behavior and returning from sign-in without losing text.
- **Backend** — Validate blank, oversized, multilingual and ambiguous inputs. Preserve the original request. Show unsupported limits explicitly. No job or debit on invalid input.
- **UX** — Measure time to submit, mistaken clicks and whether people understand what happens next. Alternate prototype order to reduce bias.
- **Users** — Give a subject of their choice and no instructions. Ask them to predict the result and cost before submitting.
- **Exit** — At least 4 of 5 submit within 30 seconds unaided. Everyone understands whether the action costs money. Keep the simpler path only if the comparison supports it.

## 3. Deliver one complete video before building more controls

- **Build** — Connect a supported sample prompt to a single tracked job. Automatically prepare the lesson, narration, visuals, captions and MP4. Use the existing jobs where useful. Open directly on a player with replay and download. Keep intermediate approvals optional.
- **UI** — Exercise queued, active, slow, failed, ready, fullscreen and download states. Reload in each state. Check playback on a real phone.
- **Backend** — Trace one request to one owned output. Double-submit, reconnect and restart the worker. Probe audio, frame count and duration. Verify the downloaded file plays outside the app.
- **UX** — Use truthful stages, no invented progress percentages. Measure submission to first playable frame separately from time spent interacting.
- **Users** — Ask participants to create the example and save it for offline viewing. Ask where they think the file went.
- **Exit** — At least 4 of 5 play and save unaided. Ten consecutive local runs produce playable files without duplicate work. This proves delivery only.

## 4. Prove the video teaches the requested lesson

- **Build** — Translate prompts into an audience, learning objective, explanation, worked example and takeaway. Check claims against traceable evidence, re-lint the final rewritten script and validate scene alignment. Ask one clarifying question only when the missing detail changes the answer. Surface uncertainty instead of guessing.
- **UI** — Make sources and a transcript available beside the player. Show a clear correction when a prompt assumes something false.
- **Backend** — Freeze 30 unseen prompts across science, history, math, practical skills and everyday questions. Include vague requests, false premises, conflicting instructions and unsupported topics. Store expected concepts, common misconceptions and acceptable refusals before generating. Count failures and refusals separately.
- **UX** — Two independent reviewers score correctness, relevance, level, clarity and usefulness of visuals from 1 to 5. Resolve disagreements against sources. Review generated images, labels and narration together.
- **Users** — Ask learners to explain the idea before and after viewing, then solve a new example. Use a predefined answer key and viewers unfamiliar with the topic.
- **Exit** — No material factual error in the reviewed set. At least 90% of supported prompts score 4 or better on every dimension. At least 4 of 5 learners solve the transfer task. Fixtures alone cannot pass this step.

## 5. Make the video worth watching and accessible

The [editorial motion prototype and its remaining review and release work](pending-work.md#editorial-motion-for-short-lessons) are tracked separately.

- **Build** — Choose visuals that demonstrate the concept, including diagrams when helpful. Synchronize narration, captions, pauses and emphasis. Offer transcript, captions and familiar playback controls.
- **UI** — Check long captions, safe areas, readable labels, muted playback, seeking, speed changes and portrait versus landscape screens.
- **Backend** — Verify monotonically ordered timestamps, no missing audio, no clipped ending and expected frame duration. Inspect each transition and sample caption timing against speech.
- **UX** — Compare two visual treatments with the same script and voice in randomized order. Measure comprehension and rewinds alongside preference.
- **Users** — Ask viewers to point to the moment the explanation clicked or became confusing. Include a muted viewing task.
- **Exit** — No illegible essential text or misleading imagery. At least 4 of 5 explain the main idea without sound. Reject prettier variants that reduce comprehension.

## 6. Let people fix the result without starting over

- **Build** — Add plain-language revisions such as “Make it simpler” and “Change only the second example”. Preserve prior versions and provide undo. Introduce scene controls only for recurring unmet needs.
- **UI** — Show affected content, estimated cost and previous versions. Keep the last playable video available during changes.
- **Backend** — Rebuild only dependent media, invalidate stale assets and reject late writes. Verify unchanged asset IDs, restored versions and exact test ledger deltas using the engineering backlog matrix.
- **UX** — Measure time to correct a single mistake and whether users can predict what changes.
- **Users** — Ask them to replace one example, compare versions and restore the original.
- **Exit** — At least 4 of 5 complete all three actions unaided. No unrelated scene changes or duplicate charges.

## 7. Prove reliability, privacy and fair charging

- **Build** — Add resumable jobs, clear retry and refund states, ownership checks, retention controls, rate limits and a test-only checkout. Choose pricing after measuring costs and user demand.
- **UI** — Test sign-in interruptions, exhausted balances, cancellation, unavailable services, deletion and expired downloads.
- **Backend** — Inject queue, media, render and storage failures. Test two owners, duplicate callbacks, concurrent debits, stalled runs and deletion. Verify exactly one refund when due. Run 100 simulated jobs with logged outcomes.
- **UX** — Make the next action, saved work and balance obvious after every failure.
- **Users** — Interrupt a generation, then ask users to recover, find their video and explain their balance.
- **Exit** — All accounting and ownership assertions pass. No stranded runs. Everyone correctly identifies the cost and refund outcome. Real payment readiness remains unverified until separately tested.

## 8. Decide whether it is ready for the market

- **Build** — Prepare a limited pilot, support channel, monitoring, rollback procedure and a documented cost ceiling. Obtain separate approval before paid or public operations.
- **UI** — Run the full journey on supported real devices and browsers, including an accessibility review. Verify exported playback outside VidLash.
- **Backend** — In an approved production-like environment measure completion, p50/p95 time to playable, provider cost per successful minute including retries, error rate and recovery. Rehearse rollback. Set the latency and cost budget before the pilot using baseline evidence.
- **UX** — Compare against participants’ existing method using equivalent topics, randomized order and blind output ratings. Include people who abandon. Compare effort, accuracy, comprehension and willingness to reuse.
- **Users** — Recruit at least 20 new creators for a seven-day pilot and separate learners for comprehension checks. Observe whether creators voluntarily make another lesson. Ask non-returners why.
- **Exit** — Proposed pilot targets are 18/20 unaided first videos, 16/20 rated useful enough to use unchanged, 10/20 voluntary repeat creators, and at least 95% successful eligible jobs. Require zero critical defects, the agreed cost and latency limits, and no loss of comprehension against the alternative. Report raw counts and limitations. Expand the pilot before making market leadership claims.

## Report to share after each step

| Check | Status | Evidence | Issue and next action |
|---|---|---|---|
| UI | Untested | Screenshots, device, browser | |
| Backend | Untested | Test output, run IDs, spend and ledger | |
| UX | Untested | Task time, errors, accessibility findings | |
| Real users | Untested | Anonymous outcomes, help needed, observations | |

Include build ID, test mode, sample size, exclusions, before/after results, remaining risk and **advance / revise / blocked**. Link the actual video when applicable. Keep failed runs in the denominator. Never count prototype feedback as evidence of live model quality.

[Engineering backlog and regression matrix](implementation-plan.md)
