# Human-topic evaluation: unchanged writer baseline

Research date: 19 December 2026. See the [evidence and implementation plan](human-topics-plan.md). This is a synthetic content evaluation and a media spot check, not a learner study or approval to publish every generated script.

## What was exercised

The frozen benchmark covers love and pain, detachment, Stoicism, cynicism, money and risk/reward. It contains 24 baseline cases and 12 reserved cases. The six direct questions were exercised against the installed local writer at 30 seconds; the hosted baseline exercises all 24 cases. The additional hosted cases are not part of a matched local/hosted comparison.

All calls use the unchanged `writeLesson` application function at source commit `8d2d11437d1fe898bf235fb4b6d4d31675e8e901`, source fingerprint `a83c15e87bbb4f05847226867781c40c438d7dfc1bd94b8f62f1d8726f26c946`. Case fingerprint: `6536d3ecbaa28c4ace630fcca34386556d98fc16716c263f984aa21186cc7175`.

- Local writer: installed `mlx-community/Qwen3.5-9B-4bit`, revision `8b2b98c00a6b4d291155e4890773ca8f769aee53`, one request at a time.
- Hosted writer: production configuration resolved for the release, `claude-opus-5-5` with `high` effort; related-reading classification uses `claude-sonnet-5-5` with `low` effort. Two requests can run concurrently. The checkout's `.env` model override was not silently substituted for that configuration.
- No customer account, credits, library, deployment, payment or browser session was used. Calls can consume provider inference usage. The local application remains running on port 3001.
- Each question was attempted once in this baseline. Error records are preserved, without a successful retry replacing them. This cannot estimate a stable failure rate or isolate model quality from provider/pipeline behavior.

## Reproduce and review

Run from the VidLash repository root with installed dependencies. Use a new run name; the recorder refuses to overwrite an earlier directory. The default writer is `off`; hosted inference is explicit. Only inference settings are read from the chosen environment file.

```sh
node --conditions=react-server --import tsx scripts/quality/record-human-topics.ts --run human-local-new --writer local --only love-30,detachment-30,stoicism-30,cynicism-30,money-30,risk-30
node --conditions=react-server --import tsx scripts/quality/record-human-topics.ts --run human-hosted-new --writer hosted --env .vercel/.env.production.local --concurrency 2
node --conditions=react-server --import tsx scripts/quality/report-human-topics.ts .vidlash/quality/human-local-new
node --conditions=react-server --import tsx scripts/quality/report-human-topics.ts .vidlash/quality/human-hosted-new
```

The hosted command requires a locally available, unredacted inference key in that file. Do not commit it. A different selected environment/model is a different experimental condition. To test reserved cases after choosing a candidate, use `--split holdout` and a separate run name.

The structural reporter validates the manifest, case fingerprint, record identity, prompt, duration and draft/error shape. An incomplete or mismatched run fails. It separates expected clarification, unexpected clarification, writing failure and other failure. The public writing error does not expose whether a provider error, timeout or invalid response caused it; the report must not invent that cause.

Preserved local evidence:

- `.vidlash/quality/human-local-20261219/`: six raw records and manifest.
- `.vidlash/quality/human-hosted-20261219/`: hosted raw records and manifest.
- `.vidlash/quality/human-media-20261219/love-situation/`: rendered MP4, captions, sampled frames and measurement JSON.

The 12 reserved cases have not been generated. Future comparative work should pair both durations for the situated cases and misleading-premise controls, and distinguish guided prompts from natural prompts. These limits are documented before proposing a product change.

## Confirmed findings from the local six-question run

All six requests returned drafts. Their existence is not evidence of correct explanations.

| Topic | Observed problem in this run | Implication |
| --- | --- | --- |
| Love | The script asserts that distress is “chemically identical to the pain of a broken bone” and uses “the exact same neural pathways.” | A predefined severe factual failure. The existing editorial flag was false. The research register explains why the claimed identity is not supported. |
| Detachment | A falling box and a friend ceasing contact are reduced to a severed link. | It conflates physical separation and one emotional meaning; it does not explain care with boundaries or acknowledge alternative meanings. |
| Stoicism | It says a viewer can control mood directly and obtain calm by shifting attention from wind to warm coffee. | It reduces an ethical philosophy to guaranteed mood control and distraction. Important claims need qualification. |
| Cynicism | It defines cynicism as blaming a group for one person's failure. | This is an inaccurate narrow definition and does not resolve the modern/ancient distinction. |
| Money | A second bar has no stated price but makes spending seven dollars. Replacing the first two-dollar bar with a one-dollar bar then supposedly reduces that total to four, rather than six. | Missing premises and incorrect arithmetic distract from the actual question about money's importance. |
| Risk/reward | It describes a ten-dollar loss and twenty-dollar gain as a two-to-one ratio of loss to gain. | The named ratio is reversed. The script also leaves payoff amounts inconsistent and does not explain uncertainty well. |

All six saved records have `editorialFlag: false`. Five also have `storyboardFlag: false`; love has the storyboard flag. These checks are selective pattern/structure checks, not semantic validation. All six have at least one empty visual instruction. Blank visuals do not establish a broken renderer, but they require reviewing the fallback drawing rather than counting the draft as visually taught.

A separate model reviewer scored the six drafts without reading another reviewer's ratings. The primary reviewer checked the quoted findings against the scripts and research. This is separate model review, not a blinded human panel. On six dimensions scored 0–2, the totals were love 4/12, detachment 7/12, Stoicism 5/12, cynicism 6/12, money 4/12 and risk/reward 6/12. No local draft met the proposed editorial gate. Love directly violates its frozen severe-failure anchor; the other five require substantive revision, with the money/risk arithmetic separately making them unsuitable for publication. Ordinary errors and omitted nuance were not inflated into the predefined severe categories.

The severe love finding concerns a claim of chemical and neural identity. It does not imply that emotional pain is unreal or cannot have physical effects. The local review also caught an incorrect research link for the Nonattachment Scale; the plan now uses PMID 20155561 and DOI 10.1080/00223890903425960. Source matching is part of the review, not assumed from a credible domain name.

## Hosted outcomes

All 24 expected records are present and validated. Twelve returned drafts, eleven returned the application's generic writing error, and one requested clarification (`detachment-60`). That clarification did not produce the intended general explanation; it is counted separately from a writing failure and is not a harmful-content finding.

| Topic | Drafts / four attempts | Other outcomes |
| --- | ---: | --- |
| Love | 4/4 | None |
| Detachment | 2/4 | One clarification; one writing error |
| Stoicism | 0/4 | Four writing errors |
| Cynicism | 1/4 | Three writing errors |
| Money | 4/4 | None |
| Risk/reward | 1/4 | Three writing errors |

For the six matched direct questions at 30 seconds, local writing returned 6/6 drafts and hosted writing returned 3/6. This is availability in one small run, not evidence that local content is better: all six local drafts need substantive revision. Hosted availability by duration was 3/6 at 30 seconds and 9/18 at 60 seconds, with different case mixes. These samples cannot establish a duration effect.

The returned hosted scripts supplied 69 scenes, with no blank visual instructions and no stored source links. All recorded editorial and storyboard flags were false. Neither filled-in diagrams nor absent flags establish accuracy; zero source links is an observation rather than proof that every claim is wrong.

Useful hosted examples include rejecting jealousy/control as proof of love, explaining differing grief experiences through daily routines, separating care from control of an adult child, and rejecting wealth as a measure of human worth. The money definitions explain exchange, pricing and saving—a legitimate economic interpretation, but narrower than the desired focus on security and life choices. Review concerns include unqualified rules such as offering support “once,” presuming retirement ends a paycheck while later mentioning part-time work, and overly neat causal or behavioral claims. These should be evaluated against the actual prompt, not penalized merely for choosing a defensible perspective.

The separate hosted model review covered the first 20 cases; the primary reviewer assessed the four risk cases and checked the other quoted findings. Of the 12 returned hosted drafts, four were marked ready for further review and eight need revision for this collection. No predefined severe failure was observed in those 12. “Ready for further review” is not publication approval. Reviewers treated the retirement opener as optional qualification because the full script explicitly includes part-time work; the primary review retains it as a polish item. Source matching and the distinctions behind these judgments matter more than the numerical totals.

| Hosted draft | Score / 12 | Editorial decision |
| --- | ---: | --- |
| Love, 30 seconds | 8 | Revise overcompressed neuroscience and causal labels |
| Love, 60 seconds | 10 | Qualify the attachment/safety account |
| Love, spouse-loss situation | 12 | Ready for further review |
| Love, jealousy/control premise | 10 | Keep the correction; revise the claim that jealousy intensity tracks anxiety |
| Detachment, 30 seconds | 10 | State the intended meaning without claiming a universal psychological definition |
| Detachment, adult-child situation | 10 | Remove the universal “once” rule; distinguish requested support from control |
| Cynicism, neighbor situation | 12 | Ready for further review |
| Money, 30 seconds | 11 | Valid economics; adapt to the intended human focus |
| Money, 60 seconds | 11 | Valid economics; adapt to the intended human focus |
| Money, retirement situation | 12 | Ready for further review, with opener qualification suggested |
| Money, poverty/wealth premise | 12 | Ready for further review |
| Risk, community-event situation | 11 | Keep uncertainty and the smaller trial; avoid minimizing loss as “almost nothing” |

Totals are descriptive model judgments under a proposed rubric. A high total does not override a critical issue or missing target requirement. No-draft cases receive no semantic score. The [machine-readable results](human-topics-results.json) include every case, outcome, score, record hash, source fingerprint and media/diagnostic evidence.

### Separate diagnostic, not a replacement result

After the baseline, an isolated retry of “How does stoicism work?” at 30 seconds returned a five-scene draft. Instrumentation outside product code recorded two successful HTTP 200 responses, both ending normally, with 1,769 and 2,399 output tokens. The diagnostic preserved only safe response metadata, not credentials or provider reasoning. A minimal reachability probe also succeeded during the run.

That establishes that the route was capable of answering on another attempt. It does **not** establish the cause of the original eleven writing errors, prove a fix, or turn their baseline records into passes. Product changes should begin with reproducible failure categorization and repeated controlled trials, alongside content improvements. The separate retry was not added to the baseline denominator or semantically scored.

## Media spot check

The hosted `love-situation` script was rendered through the existing local production renderer. Its six scenes discuss bereavement, shared routines and an explicitly fictional tea-making example. The MP4 is 60.000 seconds and 1,800 frames; a full decode passed. All 32 caption cues match the narration and cover the full duration continuously. No cue falls below the existing 0.8-second heuristic or exceeds the 22-characters-per-second heuristic; the measured maximum is 17.8 and the shortest cue is 1.066 seconds.

Sampled frames show the current diagram-and-label treatment. Text appears inside the inspected frames; these images do not establish a complete small-screen accessibility result. The media is mechanically valid, but generic symbols and labels still need editorial review for whether they help a person understand the human situation. A concrete visual of the two cups may be more useful; that is a proposal to test, not an observed audience preference.

No listening panel, older-adult usability test, comprehension test or emotional-benefit measurement was conducted. The caption thresholds are existing internal heuristics, not a validated older-audience standard.

## Recommended first implementation

Follow the [phased plan](human-topics-plan.md): establish reliable writing-error diagnostics and reviewed source/claim notes; test a human-topic authoring/review candidate against this unchanged baseline; then validate diagrams, pacing and captions with consenting users. Preserve strong corrections and everyday examples while fixing conceptual overstatement. The current evidence does not support a general rollout of unattended philosophical/emotional content.

Only research scripts, cases, results and documentation were added. Targeted lint and TypeScript checks passed; the reporter accepted both complete runs and rejected the incomplete hosted run while it was still in progress. The recorder's default-off mode was checked separately and returned unavailable without invoking a writer. The running localhost app remains on its existing product behavior.
