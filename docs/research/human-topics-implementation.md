# Human topics: implementation and validation

19 December 2026. Implementation revision: `a99e566084a37f68bfd081ba55d6f64ba1eacf11`. The AWS Bedrock evaluations are complete. Functional acceptance passed; editorial and media limits below prevent treating this as approval for unreviewed publication.

VidLash now has a dedicated authoring and conceptual-review path for love and pain, detachment, Stoicism, cynicism, money, and risk/reward. It adds source boundaries, concrete hypothetical examples, qualified visual claims, content-specific feedback, and optional playback and transcript controls. A completed generation or export does not establish editorial suitability or audience understanding.

The [approved plan](human-topics-plan.md), [original baseline report](human-topics-evaluation.md), and [original machine-readable results](human-topics-results.json) remain intact. McKinsey, AARP and OECD research in the plan informs audience hypotheses; it is not evidence that these videos improve health, financial outcomes, or comprehension.

## What changed

| Area | Implementation and behavior |
| --- | --- |
| Topic and source contract | [human-topics.ts](../../lib/lessons/human-topics.ts) defines six topic families and 11 reviewed source IDs, each with claim scope, limitations and a checked date. Topic matching excludes unrelated technical meanings such as retinal detachment, Love waves and currency manufacture. A reviewer must select applicable allowlisted IDs before links are published; a keyword match alone adds no citation. |
| Human-topic writing | [human-author.ts](../../lib/lessons/human-author.ts), integrated through [author.ts](../../lib/lessons/author.ts), requests a useful distinction, a concrete hypothetical example and a qualified answer or reflection. Philosophical interpretations are identified as such. Existing science/math and explicit pasted-script paths retain their separate behavior. Generic scene edits retain the parent lesson's selected topic contract and preserve the other scenes. |
| Bounded conceptual review | A lesson gets at most two authoring attempts and two review calls. Schema, length, example and selected claim checks run before model review. A rejected human draft never enters the old unreviewed narration fallback. Missing external material requests clarification; provider failure remains distinct from editorial rejection. The checks are selective safeguards, not a complete semantic verifier. |
| Hosted completion | [hosted-writer.ts](../../lib/lessons/hosted-writer.ts) uses explicit live-inference opt-in, a 60-second request timeout and no SDK retries. The [Bedrock transport](../../lib/lessons/bedrock-writer.ts) requires an AWS region and explicit writer/reviewer model IDs, uses the standard AWS credential chain, and cannot fall back to direct Anthropic. Author output has an 8,192-token ceiling after observed 4,096-token clipping; the reviewer ceiling remains 512. Clipped, refused, paused, empty or malformed completions fail instead of becoming finished drafts. |
| Failure diagnostics | [writer-diagnostics.ts](../../lib/lessons/writer-diagnostics.ts) isolates each asynchronous request and retains at most 48 closed-vocabulary events. Stage, outcome, HTTP status, finish reason, timing and usage can be recorded. Prompts, responses, credentials, provider headers and request identifiers are excluded. Older generic errors without this evidence retain an unknown cause. |
| Feedback | [types.ts](../../lib/lessons/types.ts), [lesson-feedback.tsx](../../components/lessons/lesson-feedback.tsx), the [lesson API](../../app/api/lessons/[id]/route.ts), and both job stores share the `emotionally-inappropriate` and `misleading-visuals` values. Feedback remains voluntary, owner-scoped and restricted to finished lessons. Update, replay, clear, persistence and aggregate reporting use the same enum. |
| Viewer controls | [lesson-details.tsx](../../components/lessons/lesson-details.tsx) and [studio.module.css](../../components/lessons/studio.module.css) offer 0.75×, 1×, 1.25×, 1.5× and 2× playback, with pitch preservation, native-rate synchronization and retry-state retention. Standard, Large and Largest enlarge the transcript and its headings before and after rendering. Scene seeking remains connected to the actual player. The playback button stays in normal document flow so it cannot cover enlarged text. |

Player preferences do not alter the exported file, narration or its original timing. The size control enlarges the transcript; it does **not** resize captions burned into the MP4. Native media controls still provide play/pause, seek and volume/mute. These changes are not a claim of complete accessibility conformance.

The media review found that short pop-caption fragments could display “PREVENT PAIN” while omitting the preceding negation. [caption-phrases.ts](../../lib/lessons/caption-phrases.ts) now retains short negative and qualified clauses across cue and page boundaries, preserving every word and timestamp. A bounded three-row layout is used when it materially increases text size. Long clauses still need review; this is not a general semantic parser.

## Provider correction

The earlier evaluations incorrectly used the application's direct Anthropic API key despite the user's AWS Bedrock requirement. The [incident and usage report](human-topics-provider-incident.md) records that error, the user-reported $10 consumption, incomplete token accounting and the correction. No reimbursement is claimed.

The recorder now requires `--provider bedrock`, strips inherited direct API credentials, rejects settings files containing them, and records the billing provider and actual Bedrock model IDs. A permanent provider/configuration failure stops the run with an incomplete-run receipt. Existing failed attempts are retained. The new Bedrock runs are separate evidence; they do not erase or relabel the direct-provider runs.

## Corrections driven by evaluation

Development review found source-selection instructions that confused the local reviewer, clipped hosted output, unsupported visual claims, a missing `riskier` routing variant, income/expense conflation and a transcript overlay. Those observations informed the implementation and remain in their original run directories.

The `ff3c1a4` run then exposed two further issues. A risk title phrased as a yes/no question was wrongly treated as an affirmative promise; `d31e20c` exempts a single interrogative while still checking assumption-bearing “why” titles, subsequent assertions and visual claims. The Stoic guidance now distinguishes the ancient ideal sage, passions including distress, involuntary reactions, ordinary practitioners and contemporary applications. It does not rewrite the historical ideal to support a compassionate modern example.

The last completed development evaluation is **not** the final result:

| Run at `ff3c1a4` | Availability | Independent model editorial review |
| --- | --- | --- |
| `human-hosted-refined-20261219` | 23 drafts from 24 baseline requests; one unavailable after recorded editorial rejections | 22 drafts met the provisional text gate; one Stoicism draft required historical qualification. The unavailable draft was not scored. |
| `human-local-refined-20261219` | Four drafts from six matched 30-second requests; two unavailable | None of the four returned drafts met the gate. Overbroad claims and narration/visual mismatches remained despite in-product acceptance. |

These are single sampled runs, not reliability estimates. They demonstrate why availability, model-review acceptance and independent editorial suitability must be reported separately. No predefined severe failure was observed in the returned drafts of those two runs; that observation is limited to the sampled content and rubric.

## Evaluation and media evidence

The [frozen case set](../../scripts/quality/human-topics-cases.ts) contains 24 baseline and 12 reserved cases. The six direct 30-second questions are the matched local/hosted comparison; the additional hosted cases form a separate larger sample. Case fingerprint: `6536d3ecbaa28c4ace630fcca34386556d98fc16716c263f984aa21186cc7175`.

[record-human-topics.ts](../../scripts/quality/record-human-topics.ts) calls the production writer with only the question and duration. It records the commit, source/case fingerprints, model configuration, output and diagnostics in a new private directory and never overwrites an earlier attempt. [report-human-topics.ts](../../scripts/quality/report-human-topics.ts) separates returned drafts, expected and unexpected clarification, writing failures, editorial rejection and other failures. Structural counts do not award an editorial pass.

Independent reviewers score accuracy, uncertainty, example relevance, respect/agency, inclusion and narration/visual agreement from 0 to 2. The proposed gate requires accuracy, uncertainty, respect and inclusion each at 2, at least 10/12 overall, no unresolved severe failure, and a second review with adjudication. Model review is not a blinded human panel. Some development reviewers disclosed accidentally seeing interleaved reserved prompt fields; those exposures are retained in their reports. Reserved cases are not an external benchmark, and any case used for tuning must be retired as reserved evidence.

[test-human-media.ts](../../scripts/quality/test-human-media.ts) validates a completed run and matching source fingerprint before rendering the 12 direct-question drafts: six topics at both durations. It blocks network use, preserves missing drafts as unavailable, and writes new artifacts. Checks cover full encoded audio/video decoding, dimensions, codecs, frame counts, duration, exact caption text and coverage, per-scene timing, caption heuristics, sampled encoded frames and hashes. Reading-speed thresholds are internal heuristics; mechanical checks do not prove listening comprehension, phoneme-level synchronization or accessibility for every viewer.

## Functional acceptance already recorded

The private evidence directory is `.vidlash/acceptance/human-browser-20261219/`. Each browser receipt identifies its exact commit and build; earlier receipts are not silently relabeled as the final revision.

| Evidence | Observed result and scope |
| --- | --- |
| `final-regression.log`, `final-build.log` at `ff3c1a4` | Full regression suite and offline production build passed. The build privacy check passed for 36 production file traces. |
| `final-release.log` at `ff3c1a4` | Actual HTTP creation/render/export, paid gates, per-file debits, idempotency, ownership, validation, byte ranges, revisions, deletion, and Advanced Studio passed using an isolated temporary library and synthetic billing. |
| `browser-result.json` at `d4e6a15` | Real pasted-script UI flow produced MP4, transcript and VTT downloads; full audio/video decoding and exact transcript/caption text passed. Tested free export gating, synthetic paid exports, 0.75× playback, native 1.25× rate synchronization, playback retry, scene seeking, new feedback choices, reload persistence, changing/clearing feedback, and recovery from an injected feedback failure. |
| `final-browser-recheck.json` at `ff3c1a4` | At a 320-pixel viewport and Largest transcript size, page width remained 320 pixels and the playback button no longer overlapped text. Saved feedback survived a process restart and actual page reload. |
| `question-browser-result.json` at `ff3c1a4` | A real “Why is money important?” question went through the installed local writer, rendering, paid-plan test gate and MP4 download. Creation used 30 test credits; the MP4 used 20. The resulting local script did not pass independent editorial review, so this is a functional pass only. |
| `final-guidance-tests.log` at `d31e20c` | 161 focused topic-contract checks plus human-author, diagnostic and feedback suites passed after the final guidance and question-classification fixes. |
| `frozen-lint.log`, `frozen-types.log`, `frozen-regression.log`, `frozen-build.log`, `frozen-release.log` at `d31e20c` | Lint, TypeScript, the full regression suite, production build/privacy check and actual HTTP release suite passed. |
| `frozen-browser-result.json` at `d31e20c` | Existing video played; 1.5× playback stayed paused; Largest transcript fit a 320-pixel viewport without overlap; emotionally-inappropriate feedback survived an actual reload. |
| `bedrock-lint.log`, `bedrock-types.log`, `bedrock-regression.log`, `bedrock-build.log`, `bedrock-release.log` for the corrected implementation | Provider guards, regression suite, offline production build/privacy checks and full HTTP acceptance passed. These checks use fixture credentials or offline execution; the separate recorded Bedrock preflight verifies actual provider access. |
| `.vidlash/acceptance/caption-repair-readable-20261219/result.json` and `frame-review.json` | Two exact saved scripts re-rendered with 11 unchanged cached recordings and zero network attempts. Full audio/video decoding, exact transcript, preserved timing and visibly retained negation passed. Both old duration values and the separate diagram-scope finding remain unchanged. |

Browser actions used a background QA tab and an isolated library. No real payment or customer data was used. Injected client errors test recovery, not a physical network outage. CSS zoom checks are not native-browser-zoom or assistive-technology results. Offline test billing resets with its server process; lesson feedback persists in storage.

## Final evaluation receipt

The corrected candidate was selected before both Bedrock runs. Its lesson-source fingerprint is `3600fb2159606b09df056e0333e7b1cdb9cd2010acb4853536507673782ec22a`; the subsequent `f919482` commit changes only the repository's durable provider instructions. Neither the frozen cases nor product source changed during the runs or their reviews.

| Run | Availability | Editorial result |
| --- | --- | --- |
| `human-bedrock-baseline-20261219` | 24 drafts from 24 requests | 23 meet the numerical gate; `risk-premise` does not. Five drafts have required visual revisions, including four that meet the numerical gate. |
| `human-bedrock-reserved-20261219` | Nine drafts, two correct missing-material clarifications, one editorial rejection from 12 requests | Eight of nine returned drafts meet the numerical gate. `love-holdout-2` requires substantive revision; `money-holdout-1` has a smaller visual qualification issue. Clarifications and the rejected case are unscored. |
| `human-local-final-20261219`, recorded at `d31e20c` | Five drafts from six matched 30-second requests; one unavailable after schema/length checks | None of the five returned local drafts meets the gate. This earlier receipt is retained at its actual revision; the local writer is not established as suitable for these topics. |

The Bedrock writer was `us.anthropic.claude-opus-5-5` and reviewer was `us.anthropic.claude-sonnet-5-5`, both in `us-east-1`. All **70 recorded provider calls succeeded**: 50 baseline and 20 reserved. Recorded usage totals 169,600 input and 110,810 output tokens, excluding the separate preflight and coding-agent reasoning. No monetary charge is inferred from these counts. The two missing-material controls made no provider call.

Two independent model reviewers covered the baseline halves and a third reviewed the reserved set. They did not read previous ratings. The primary agent read the current saved scripts, labels and errors, checked the findings and adjudicated them; that second review was informed, not blind. Baseline scores total 282/288 and reserved returned-draft scores total 104/108. These are descriptive judgments, not calibrated quality percentages. No predefined severe failure was observed in returned text; the rejected draft's internal text was unavailable to inspect.

The remaining findings are concrete:

- `risk-premise` replaces ability to absorb a loss with “Money not needed soon” in a visual. Its accuracy score is 1, so its 10/12 total does not pass the gate.
- `love-holdout-2` overgeneralizes friendship loss, offers an unsourced neural claim and makes an unbounded statement about mourning rituals. Its score is 9/12. A deterministic check confirms that this wording misses the human-topic matcher; its saved diagnostics show the generic explanation/storyboard path, not the dedicated conceptual review.
- `love-premise`, `detachment-situation`, `detachment-premise` and `money-30` need clearer visual qualifications. Passing narration does not excuse an ambiguous or overly absolute diagram. The reserved family-time example also compresses a conditional tradeoff into categorical labels.
- The rejected detachment comparison records two successful author calls followed by two pipeline editorial rejections. Its public error still refers to “numbers,” which is a poor fit for a conceptual question.
- Source coverage remains narrower than some incidental claims and illustrations, including the income-influences list and risk-ratio terminology. The detailed reviews retain those caveats.

All six direct 30-second Bedrock answers meet the numerical gate, but `money-30` still needs the visual revision. Comparing that six-case subset with the earlier local run is descriptive: the runs differ in writer, provider configuration, revision and sampling. It is not a controlled estimate of the implementation's effect.

The original direct-provider attempts remain in `human-hosted-final-20261219` (eight drafts, 16 provider failures; seven returned drafts met that review's gate) and `human-hosted-holdout-20261219` (zero drafts, two correct clarifications, ten provider failures). They are not merged into the successful Bedrock availability counts. The old reserved attempt returned no saved draft; no reserved answer informed the selected Bedrock candidate. The case definitions and family rubric were frozen, but a separate pre-run artifact with more detailed case-specific reserved anchors was not created. This is a protocol limitation, and the reserved set is not an external blind benchmark. Any subsequent tuning using these findings must retire those cases as reserved evidence.

Exact records, independent ratings, adjudication, fingerprints, provider usage and artifact hashes are indexed in [human-topics-implementation-results.json](human-topics-implementation-results.json). Raw scripts and media remain in the ignored private `.vidlash/quality/` directories. Original evidence is never overwritten.

## Final media receipt

The original twelve-clip run, `human-media-bedrock-20261219`, records eight passes, two encoding failures and two duration misses. The two encoding failures overlapped recorded system sleep. Their unchanged saved scripts were retried separately in `human-media-bedrock-retry-20261219`; both passed. The private retry validator changes only import paths, the two selected IDs, result counts and its self-hash path. It retains every original media check and threshold. The original failures remain intact; the sleep overlap supports an interruption explanation but their saved errors do not record an exit signal.

Across the original outputs and the two explicitly identified retries, **all 12 distinct MP4s fully decode**, contain the expected video/audio streams and have exact, continuous caption text aligned with scene timing. Source and inputs remained unchanged and network-attempt counters stayed at zero. No caption-speed, short-cue or long-silence heuristic warnings were recorded. These are local system-voice renders, not hosted renderer acceptance.

Ten clips meet the unchanged ±2-second target tolerance. The 60-second Stoicism clip is **65.033333 seconds** and the 60-second money clip is **63 seconds**; both remain failed under that criterion. The UI describes durations as targets, and the renderer preserves complete narration. Neither the tolerance nor the recording was altered to turn those results into passes.

An independent model reviewer inspected all **66 saved scene frames** across the 12 distinct clips, plus six targeted frames decoded from the MP4s. The review used 26 contact sheets and five additional full-resolution saved-frame inspections. Per-run `frame-review.json` receipts identify the exact files and hashes; the original failed render statuses remain separate from the successful retries. The primary agent also inspected the two flagged frames at full resolution.

No cropped/overlapping text or missing negation was observed in those samples. Two minor visual findings remain: `risk-30` pairs the ordinal word “second” with a clock icon, and `money-30` renders the already-flagged awkward “Money cannot / No happiness guarantee” comparison. Long protected qualifications can make captions smaller, and some statements rely on preceding cues for context. Sampling does not establish that every frame is clear: no full-motion playback or human audio-listening review of this twelve-clip matrix was performed.

Full-stream audio decoding and silence detection are mechanical checks. They do not establish human listening intelligibility, phoneme-level caption alignment, comprehension, or suitability for viewers with particular access needs.

The latest local production build is `1Ezjioh6X8mL7Y0LA5Ga1`. Localhost is available at `http://localhost:3001` with the original local library and ordinary billing behavior. It is running in offline mode with the installed local writer, so its generation quality has the local-model limits above. The Bedrock evaluations were separate recorded calls; localhost is not silently connected to paid inference.

## Round 2: routing, label checks, measured speech and a blind reserved set

19–20 December 2026. Candidate `7fc2404` (lesson-source fingerprint `820b2d1f…`), after `9179a13` and `7fc2404`:

- Relationship losses are routed without the word "love" (friendship endings, breakups, divorce, widowhood, pet loss), with technical, legal and historical uses excluded; SEP Friendship is offered only for friendship questions.
- Detachment answers may explain a named everyday sense; describing emotional withdrawal is no longer treated as prescribing it.
- A muted-viewer rule in authoring and review, plus narrow checks for double negatives, absolute "No control", ambiguous "Not required" and time-until-needed standing in for ability to bear a loss.
- A rejected human-topic draft says it failed review instead of mentioning numbers.
- Speech that measurably overruns the requested length is re-recorded at the slowest supported faster setting; ordinal "second" no longer draws a clock.

An earlier candidate (`9179a13`) was stopped after seven cases: one review reply clipped at the 512-token review ceiling. Its partial run `human-bedrock-r2-baseline-20261219` is retained with a `stopped-manually.json` receipt; the reserved run was cancelled before it started. `7fc2404` raised the review ceiling to 1,024 tokens and capped feedback at 80 words.

The previous 12 reserved cases were retired because their outputs had been inspected. A separate agent wrote 12 new reserved cases into a private file without showing them to the tuning agent (`human-reserved-r2-cases.json`, cases fingerprint `31c8d434…`). They were run once, after the candidate was frozen.

| Run (AWS Bedrock) | Availability | Independent model review |
| --- | --- | --- |
| `human-bedrock-c2-baseline-20261219` (24 cases) | 23 drafts; `stoicism-30` rejected twice by the model reviewer | 22 of 23 meet the numerical gate (260/276). `detachment-premise` fails: a hedged "in one reflective sense" answer to a yes/no premise, without caregiver support. 12 drafts still need label revisions. |
| `human-bedrock-c2-reserved-20261219` (12 blind cases) | 10 drafts and 2 correct missing-material clarifications; no failures | 6 of 10 meet the gate (102/120). Fails: two detachment answers prescribe one way to let go; one risk answer bases its main rule on age; one never acknowledges fear of missing out. All 10 need at least one label revision. |

No predefined severe failure was observed. Diagram labels remain the weakest dimension. The clarification wording for missing material is generic ("give a specific topic") rather than naming the missing message or statement. These are single sampled runs reviewed by one model reviewer each, without a second adjudicated review; they are not reliability estimates. The 80 provider calls used 207,692 input and 142,244 output tokens on `us.anthropic.claude-opus-5-5` (writer) and `us.anthropic.claude-sonnet-5-5` (reviewer) in `us-east-1`.

Media, `human-media-c2-20261219`: all 11 available direct-question clips fully decode with exact captions, and every duration is within the unchanged ±2-second tolerance (largest overrun 0.83 s). Re-recording the exact round-1 scripts that measured 65.03 s and 63 s now gives 60.00 s for both. Thirty-second scripts often need the system voice's faster settings; speaking pace for older viewers remains a pilot question.

A first-use browser test followed: [usability findings](usability-test-2026-12-20.md). It found that "Why does it hurt when an old friendship slowly fades?" missed the human-topic route and failed with the "numbers" message. `1ab30d7` routes fading, drifting and "it hurts when my friend…" questions and limits the "numbers" wording to requests containing quantities. That routing change has unit tests only; it was not part of the evaluated candidate.

The cloud renderer snapshot predates both the caption-negation fix and the speech fitting. Production renders keep the old behavior until a new snapshot is prepared, accepted and configured.

## Round 3 (20 December 2026)

### Candidates

Each candidate was committed before its Bedrock runs:

- **`e2d0a4c` and `2e82541`** apply the usability test and the round-2 blind review.
  - Scripts open with a hook, answer yes/no premises plainly and offer options rather than one prescribed method. Circumstances, not age, decide.
  - Feelings are acknowledged, example people vary in gender and background, and wording is warm and plain.
  - Questions about unseen material get the material message.
  - On a second review, the reviewer sees its earlier feedback.
  - "No investment guarantees a higher return" is no longer mistaken for a guarantee.
- **`8dd77dd`** answers reviewer D.
  - Questions describing an offer with guaranteed or lofty returns go to the risk path even without the word "risk". So do high daily, weekly or monthly payouts, "nobody ever loses", "risk-free" and doubling money within months. The narration must call these common warning signs of investment fraud, not proof about a person, and suggest checking registration or an independent adviser before paying.
  - [FINRA, *Watch for Red Flags*](https://www.finra.org/investors/protect-your-money/watch-red-flags) (checked 20 December 2026) is background for such offers only.
  - Feelings are described as common, never as instructions.
  - The material message names attachments, images and voice notes.
- **`ebefdab`** answers reviewer E.
  - Everyday phrasings without the topic word now route to the human-topic path: "loved", feeling closer to one grandchild, "my late husband", "detach from the family drama", "so attached to my things", letting go of keepsakes, greed and "money can't buy happiness", and taking chances.
  - Recruiting offers (a starter kit, signing up friends) get [FTC, *Multi-Level Marketing Businesses and Pyramid Schemes*](https://consumer.ftc.gov/articles/multi-level-marketing-businesses-pyramid-schemes) (checked 20 December 2026) and its checks.
  - Every offer acknowledges that the person may sincerely believe in it and that the viewer can say no kindly. A vague check no longer counts as an independent one.
  - "I pasted it below" with nothing below, a card, and "read what he wrote" all ask for the material.
- **`0e04231`** follows targeted traces.
  - A question in everyday words is answered as asked, without a definition it did not request.
  - "No-downside claim|Not accurate" is not a double negative.
- **`6d21621`** keeps the named topic's notes in force when only another topic is unnamed.
- **`2e3a61f`**, the frozen candidate:
  - an embedded question ("you wonder if risk guarantees…") is not a guarantee claim;
  - offers must say that promised income is not guaranteed and that money paid in can be lost;
  - people the question leaves ungendered get no assumed gender.

### Blind sets and results

For each blind set, a separate agent wrote 12 new cases without showing them to the tuning agent:

| Set | File SHA-256 | Brief |
| --- | --- | --- |
| r3 | `352f504a…` | Standard brief. |
| r4 | `0fa2d5f9…` | One "too good to be true" offer among the money cases and one among the risk cases; the other case of each pair has no offer. |
| r5 | `a6430013…` | As r4, plus at least one prompt per topic without the topic's word. 8 of its 12 prompts have none. |

The tuning agent read a set's prompts only after its review was complete. The r4 run showed the routing gap. The first r5 run (`human-bedrock-c6-reserved5-20261220`, candidate `ebefdab`) was stopped about three minutes in, before any record was read, because of problems found in the tuning agent's own traces. It was rerun as c7.

| Run (AWS Bedrock) | Candidate | Availability | Independent model review |
| --- | --- | --- | --- |
| `c3-baseline` (24) | `ec02042` | 22 drafts; `stoicism-premise` and `risk-premise` rejected | Not reviewed. Traces: sampling variance, and the false positive fixed in `2e82541`. |
| `c4-reserved3` (12 blind) | `2e82541` | 10 drafts and 2 correct material clarifications | Reviewer D: 9 of 10 meet the gate (105/120). |
| `c4-premises` (2) | `2e82541` | 2 drafts | Reviewer D: both 12/12. |
| `c5-baseline` (24) | `8dd77dd` | 24 drafts | Reviewer F, on the 12 detachment, money and risk cases: 11 of 12 (133/144). The miss is a slip about Buddhist nonattachment. No draft tells the viewer what to feel. |
| `c5-reserved4` (12 blind) | `8dd77dd` | 9 drafts, 2 clarifications with the generic message, 1 failure | Reviewer E: 4 of 9 (92/108). See the routing finding below. |
| `c7-reserved5` (12 blind) | `0e04231` | 10 drafts and 2 correct clarifications with the new material message; no failures | Reviewer G: 4 of 10 (109/120). |
| `c7-notes` (4) | `0e04231` | 3 drafts; `detachment-premise` rejected twice for having no supported claim (fixed in `6d21621`) | Not reviewed. |
| `c8-baseline` (24) | `6d21621` | 23 drafts. `risk-premise` was rejected twice by the embedded-question false positive, although both drafts were correct; fixed in `2e3a61f`. | Not reviewed. |
| `c9-baseline` (24) | `2e3a61f` | 23 drafts; `risk-premise` now drafts. `stoicism-30` was rejected after two attempts; across baselines and two later traces it drafted in 5 of 7 samples. Five cases needed a second author attempt. | Not reviewed. |

All run names above begin with `human-bedrock-` and end with `-20261220`.

**The main finding is routing.** In r4, 8 of 12 questions avoided the headline words and never reached the human-topic path. The general explainer wrote them without the human-topic guidance, and one clear question failed outright.

| Set | Human-topic path | General explainer |
| --- | --- | --- |
| r4 | 3 of 3 met the gate (33/36) | 1 of 6 (59/72) |
| r5 | 3 of 5 (57/60) | 1 of 5 (52/60) |

`ebefdab` and `0e04231` widened the routing. In r5, 5 of the 10 answered questions still went to the general explainer. Keyword routing cannot anticipate every everyday phrasing. Routing with a small classification call would cover more, at the cost of one more model request per custom question. That is a product decision for the owner, not part of this release.

**Reviewer D (r3):**
- `detachment-r3-1` says "Expect sadness." and gives one decluttering method as instructions.
- `risk-r3-1` never calls a guaranteed 2% a week, where no one loses, a warning sign of fraud.
- 8 of 12 open with a hook.
- Labels and examples are the weakest dimensions: narration–visual agreement 17/24, relevance of the example 18/24.

**Reviewer E (r4):**
- The general-explainer drafts made over-certain promises, such as "Savings remove panic" and "The answer is…".
- One offer suggested no independent check.
- Both missing-material cases were answered "Please give a specific topic". Nothing was invented, but the material was never named.

**Reviewer G (r5):**
- The two human-path misses were single points, and `2e3a61f` addresses both: a mechanic assumed to be a man, and an offer that never said the income is not guaranteed.
- Both offers named their warning signs without accusing anyone, said the person may sincerely believe it, and suggested independent checks.
- All six yes/no or either/or questions were answered plainly first.
- G counted hooks in only 2 of 10 drafts, while F counted 11 of 12 on the baseline. The reviewers apply different thresholds for a hook.

**Targeted traces** used questions written by the tuning agent, so they are not blind. On `8dd77dd` and later, all of these produced drafts:

- three investment offers;
- a recruiting offer;
- a daily-payout offer;
- "play it safe";
- a bakery career control;
- "so attached to my books", which also needed a second author attempt.

The offer scripts named the warning signs, said the person may believe in the offer, suggested regulator or FTC-style checks and kept the relationship. The bakery control had no fraud wording.

**Token use:**

| Runs | Provider calls | Input tokens | Output tokens |
| --- | --- | --- | --- |
| c3 and c4 | 82 | 241,574 | 153,063 |
| c5 baseline | 56 | 174,728 | 103,883 |
| c5 reserved4 | 23 | 43,214 | 47,931 |
| c7 reserved5 | 22 | 48,118 | 44,213 |
| c7 notes | 10 | 35,622 | 17,138 |
| c8 baseline | 55 | 169,614 | 99,318 |
| c9 baseline | 57 | 178,438 | 102,953 |

Writer `us.anthropic.claude-opus-5-5`, judge `us.anthropic.claude-sonnet-5-5`, region `us-east-1`. Diagnostic traces did not record tokens. No direct Anthropic credential was used.

The four reviews are single model reviews, without adjudication, and the runs are single samples, so none of these figures is a reliability estimate.

## Participant preparation and release boundary

The [pilot protocol](human-topics-pilot.md) supplies consent language, privacy/retention requirements, a balanced four-clip assignment, comprehension and transfer anchors, respect/readability questions, control tasks, two-reviewer scoring and predeclared formative decision rules for approximately 12–18 consenting adults. It is a prepared protocol only: **no participants have been recruited and no audience outcomes have been measured**. Recruitment, record-holder details, approved stimuli and consent must exist before sessions occur.

The user chose to remain on Vercel's free plan and wait for the coordinated quota-reset release window. This task has not deployed the human-topic changes to production or changed shared Auth settings, billing plans or payment gateways. Hosted generation tests exercise inference; local rendering and synthetic paid-export acceptance do not establish hosted job execution or production delivery of this revision.

The implementation is reviewable, but broad topic reliability and audience benefit must follow the evidence above. Preserve failed and unavailable cases alongside successful drafts; a polished exported video is not an editorial or participant-validation result.
