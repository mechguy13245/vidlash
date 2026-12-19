# Offline draft evaluation

The 19 December 2026 baseline produced **270 drafts for 270 answerable prompts**. One of 30 clarification controls received an invented chart example. The saved drafts used the calculator for 34 of 36 fraction comparisons. The current calculator passes all 36 at both durations in a separate offline check.

## Record a fresh run

Use a new directory name each time to preserve the earlier result. The [recorder](../../scripts/quality/record.ts) uses only the frozen synthetic prompts. Without `--writer` it explicitly disables custom writing, so any unsupported question will be reported as unavailable. The optional writer uses the application's configured local model. Verify its destination before enabling it. The one-time AWS evaluation adapter is separate from the application.

```sh
node --conditions=react-server --import tsx scripts/quality/record.ts --run local-a --writer
node --conditions=react-server --import tsx scripts/quality/evaluate.ts .vidlash/quality/local-a
```

For a small direct check, record with `--run spot --only case-242,case-286,case-300` without a writer. The full evaluator deliberately rejects incomplete directories.

## Reproduce the checks

From the repository root with Node 22 and the project dependencies installed, run

```sh
node --conditions=react-server --import tsx scripts/quality/evaluate.ts --self-test
node --conditions=react-server --import tsx scripts/quality/evaluate.ts .vidlash/sprint/baseline
```

The self-test needs only the committed [questions](../../scripts/quality/questions.txt) and project code. It checks both durations, verifies that the other 264 prompts bypass the calculator, and tests five unsupported operations or inputs. It also checks rejected record shapes, mismatched metadata, clarification messages and corrupted comparison results.

The second command needs the original local draft files, which stay out of version control. Substitute another directory to replay another run. Neither command calls a service, invokes a writer, synthesizes speech or renders video. Each prints one JSON summary. The report includes issue counts and case IDs only for observed issues. It omits prompts, draft text, sources and error messages.

- [cases.ts](../../scripts/quality/cases.ts) assigns IDs by question order and gives every fourth case 60 seconds. The other cases get 30 seconds. Keep the same question order when replaying a run.
- The evaluator reads `case-001.json` through `case-300.json` directly. Each object must have matching `id`, `prompt`, and `duration`, a nonnegative `ms`, and either a [lesson](../../lib/lessons/types.ts) with at least one scene or a nonempty `error`. It ignores unrelated filenames.
- Exit status 1 on a directory scan means a record is missing, unreadable, invalid or mismatched. The report lists the affected IDs and excludes them from observed counts. Expected denominators stay fixed even for a partial run. A complete scan exits 0 even with quality flags. The self-test exits unsuccessfully on any failed assertion.
- The 30 controls accept the `topic`, `material`, `conflict` and `clarify` codes or their exact [product messages](../../lib/lessons/messages.ts). Other errors are counted separately. All controls stay outside lesson quality totals, including any that got an answer.

## Baseline results

All 300 records matched. Of the 270 eligible drafts, 192 were generated, 35 were reference lessons, 9 were samples and 34 were calculated. There were no refusals or other errors on eligible questions.

| Automated check | Observed |
| --- | --- |
| Controls that asked for clarification | 29 of 30. 4 topic, 0 material, 10 conflict, 15 clarify |
| Fraction comparisons in calculated mode passing the answer and working checks | 34 of 36 |
| Scenes with a nonempty visual instruction | 1,444 of 1,450 |
| Drafts with visual instructions for every scene | 264 of 270 |
| Scenes with multiple art layers | 1,450 of 1,450, with 0 art errors |
| Drafts with a question mark in the first or last scene | 192 in the first scene, 2 in the last |
| Drafts with a choice diagram | 185 overall, 104 in the first scene |
| Drafts with a change cue in the final scene | 136 of 270 |
| Drafts flagged for a choice without a question mark or in the final scene | 11 of 185 |
| Other structural and editorial flags | 0 single scenes, placeholder headings, echoed prompts, generic openings, storyboard feedback or editorial hazard matches |

| Requested length | Drafts | Total narration words | Mean | Range | Word target | Outside target |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 30 seconds | 203 | 14,503 | 71.4 | 61–84 | 54–90 | 0 |
| 60 seconds | 67 | 9,523 | 142.1 | 124–154 | 107–175 | 0 |

The evaluator counts whitespace-separated narration words and uses the [writer’s preferred ranges](../../lib/lessons/author.ts) as pacing flags. Requested duration and writing time cannot establish recorded duration or caption speed.

## What needs review

- **Missing material.** Case-242 supplied no chart. The draft described a bar chart, categories and counts as if it had seen them. Ask for the chart or a description before explaining the gap.
- **Arithmetic.** The evaluator extracts both fractions from each prompt independently. It compares cross products and counts multiples to find the least common denominator. To count as verified, a calculated lesson must have the correct comparison heading, final spoken comparison, conversion headings, gap heading and six diagram instructions in order. A template change can require review. Two generated drafts missed this guarantee. A separate check of their main claims found both equalities correct. In case-286, four sixteenths and five twentieths both reduce to one quarter. In case-300, six eighteenths and five fifteenths both reduce to one third.
- **Visuals.** Cases 086, 120, 140, 146, 153 and 158 each had one empty visual. [artSteps](../../lib/lessons/art.ts) can produce layers from fallback art. Neither a nonempty instruction nor a layer count establishes that an illustration teaches the right concept.
- **Questions.** Cases 009, 017, 066, 082, 085, 102, 113, 125, 148, 171 and 222 had choice diagrams without a question mark in the same narration. An imperative can still invite a prediction. Check whether the viewer has enough information, exactly one answer fits and the reveal comes later.
- **Openings and endings.** These counts overlap. A question mark only identifies a written question. A closing change cue matches at least one of *if, when, instead, now, next time, try, change, swap, replace, suppose,* or *imagine*. Review whether the ending actually applies the lesson to a changed example.

The [editorial checks](../../lib/lessons/editor.ts) cover selected phrases and patterns. Review the claims, audience fit and diagram meaning separately. The [lesson fact check](lesson-fact-check.md) gives examples of errors that escaped structural checks. Assess audio, captions and visual timing on rendered clips, then test learner understanding with a new problem. No learner scores or viewing outcomes were measured here.
