# VidLash product checks · December 19, 2026

**Ready for a five-person usability study.** The first release question is whether someone can ask their own question, understand the result and choose to ask another. No learner took part in this sprint. The automated checks below establish narrower facts.

## First visit and recovery

The main action is **Make video**. The homepage starts with a question, 30 seconds and Pop captions. Four pre-rendered examples play on request without creating a job. The advanced Studio stays separate. A learner can open **Read while you wait** as soon as narration arrives, and the reading position stays put when the player appears. Editing and caption styling sit under **Edit video**.

| Test | Evidence |
| --- | --- |
| First visit | Chromium and WebKit played all four real previews. Chromium covered 320 px, 375 px, landscape and desktop widths. Optional controls, keyboard use, pasted-script drafts, a missing poster, an unavailable video and a retry were exercised with a simulated lesson endpoint. |
| Waiting and recovery | An isolated browser test covered delayed narration, closed and open transcripts, focus, library interruption, reload, dropped responses after acceptance, one-click retry with the original ID, feedback and revision links. |
| Real end-to-end use | Optimized local server, fresh browser and library, no mocked routes. Chromium desktop used rainbows and a 360 × 740 touch viewport used bread. Each played a preview, created a video, read during rendering, reloaded, played a scene, downloaded, restyled, rated and removed videos. The selected paragraph moved less than 0.4 px in the recorded measurements. |
| Downloads | Both original videos and both Marker revisions decoded at 1,080 × 1,920 and 30 fps for 900 frames each. Caption-only changes preserved AAC audio, VTT and transcript bytes. |
| Resilience | The [cleanup tests](cleanup-reliability.md) cover process exit during removal, restart, lease expiry, disk and SQLite errors, concurrent cleanup and preservation of a sibling render. Queue checks covered 100 jobs and 500 competing claims. |

Mobile testing used browser emulation. The runs did not cover physical handsets, screen readers or production network conditions. Wait times varied with machine load.

## Educational quality

The [frozen set](../../scripts/quality/questions.txt) has 180 open questions, 54 related questions, 30 clarification controls and 36 comparisons. The open questions span 12 groups. Related questions intentionally share topics with prepared lessons. This is a synthetic regression set, not a random sample of users. The temporary evaluation used Claude Opus through the designated VisionHack account for writing and matching. The application does not depend on Bedrock. Prepared lessons, arithmetic and validation can run without the writer. Future writers need their own evaluation.

**First pass.** The [300-draft report](draft-evaluation.md) includes every case, including the chart failure. There were 270 drafts for 270 answerable requests and 29 appropriate clarifications out of 30. These counts measure writing, not completed MP4s. The [source review](lesson-fact-check.md) covers 18 selected drafts and records transfer questions with their answer keys. It caught problems that word counts and structural checks missed.

**Targeted reruns.** The following checks changed the prompts or code and revisited known examples. They do not replace the first pass or establish unseen accuracy.

- All 30 controls asked for clarification. The missing-chart question now asks for the material before retrieving or writing an example. A rejected keyword match no longer attaches unrelated background or links. Clock reading previously linked to railway history. The retest removed those links.
- All 36 comparisons used exact arithmetic. Exhaustive tests covered 36,100 ordered proper-fraction pairs per duration. Large common denominators retain the original cuts on the bars and show the equivalent values separately.
- The 17 drafts flagged for missing visuals or quiz wording were regenerated. The count of choice scenes lacking a question mark fell from 11 to zero. Seven occurrences of three stock prompts to guess disappeared. Six original drafts lacked a visual instruction in one scene each. Two reruns fell back to plain narration for eight scenes each, so the total number of missing instructions increased from 6 to 16. Both later diagnostic reruns produced six planned scenes each. This variability remains a risk. The fallback now illustrates intact quoted examples on writing lessons, leaving ambiguous excerpts alone.
- The clock diagram uses the spoken time and preserves the hour hand's position between numbers. The reviewed geometry lesson moves the cut triangle by exactly one base length and explains when the cut fails. The updated pool lesson distinguishes rays that go straight through from slanted ones.
- No additional production model call was introduced. The existing classification now distinguishes a fully suitable script, relevant background and an unrelated match. No automatic model judge runs in production. Total calls still vary with matching decisions and existing repair attempts.

## Render review

All 38 prepared variants had visual instructions for all 204 scenes. Of 866 timing cues and 1,267 Pop caption pages, none exceeded the evaluator's speed thresholds. Nineteen scenes in 12 lessons took longer than three seconds to show the next visual detail. The longest took 7.9 seconds. The timing review found 18 flow diagrams aligned with the corresponding spoken phrase and one printing action timed to fresh ink. Preserve those dependencies. Watch for disengagement during the longer setups, especially the railway time example.

The decoded margin test passed 3,600 frames in the homepage examples, 6,454 frames across six revision and source-check renders, and 4,544 frames across the later geometry, pool and flipbook renders. Separate clock and fraction exports passed as well. The test detects blank or out-of-bounds captions. It cannot certify every possible user input or establish readability on every device.

## Decision criteria

| Measure | Target | Evidence still needed |
| --- | --- | --- |
| First video without assistance | At least 90% | New users completing their own first request unaided |
| Eligible jobs finishing with a playable download | At least 98% | Representative end-to-end traffic, including outages and timeouts |
| First result useful without edits | At least 85% | Voluntary answers before showing the editor, with nonresponse reported |
| Correct transfer to a new example | At least 80% | Blind scoring of a new problem after a single viewing |
| Critical factual errors | Zero | Independent review of the release set after correction |
| Caption overlaps | Zero | Automated margins plus visual review on real phones |
| Added runtime model calls | Zero | Same call structure. Monitor calls per completed job for changes in repair rates. |

Start the [learner pilot](../pilot.md) with five people. Note whether each person chooses to ask a second question before assigning another task. Keep a separate held-out set for future evaluations.

## Repeat the tests

Use Node 22 with the project dependencies. Run browser journeys on a disposable build with a fresh library. The real journey creates and deletes its own videos. Launch its disposable offline server with `VIDLASH_TEST_BILLING=1` and `VIDLASH_LESSON_MODEL=off` so it can exercise a simulated paid export. Install Playwright separately for optional UI tests. Set `NODE_PATH` to its node_modules directory and `CHROME_PATH` to its Chromium executable if needed. Supply an isolated loopback origin as the final argument of the browser scripts.

```sh
npm run verify
npm run test:render
node --conditions=react-server --import tsx scripts/quality/evaluate.ts --self-test
node --conditions=react-server --import tsx scripts/eval-shorts.ts --speech --pack .vidlash/narration
node --import tsx scripts/check-lesson-captions.ts public/lesson-previews/*.mp4
node scripts/quality/test-homepage.mjs "$TEST_ORIGIN"
node scripts/test-watch.mjs "$TEST_ORIGIN"
node scripts/quality/test-journey.mjs "$TEST_ORIGIN"
```

The public previews ship with the project. Rebuilding them requires the complete local 24 kHz narration pack. Set `VIDLASH_NARRATION_DIR` to its folder and run `node --conditions=react-server --import tsx scripts/quality/build-previews.ts`. The preview files are 720 × 1,280 fast-start H.264 with 48 kHz stereo AAC. No example request should call the writer or create a private render.
