# VidLash verification record

**Historical rehearsal record.** For the latest credit policy, 28-issue fixes and final checks, read [UX fixes and release verification](research/ux-fixes-verification.md) and [credits and plans](credits-and-plans.md). The pricing and counts below describe earlier builds.

**Decision on 19 December 2026 — local rehearsal passed. Public release is blocked.** The main workflow makes playable videos from questions on this Mac. Free-form generation has produced material errors. The user study, independent subject review, real-device testing and hosted operations are open.

The initial offline rehearsal used `cdf24c2` plus workspace changes, Node 22.23.4, Next 16.4.6, an Apple silicon Mac, Samantha speech, the bundled FFmpeg tools and local MLX. The app ran on loopback with connected AI, media, database and billing disabled. The one-time model download and checking reference links required network access.

The subsequent [product walkthrough](ux-walkthrough.md) included an isolated VisionHack Bedrock session for writing, reviewing and voicing the founder examples. The optimized release and rendering tests passed independently of that session. The walkthrough separates the custom Remotion films from exports produced by the app.

## Results by step

Rows correspond to the [product plan](product-plan.md). “Walkthrough” means a developer or automated interaction with a running app. No recruited users took part in these checks. Each human gate remains open, including the five-person rounds, accessible-device study and seven-day pilot. [Study materials and anonymous observation form](pilot.md).

| Step | UI and UX walkthrough | Backend check | Release decision |
|---|---|---|---|
| 1. Baseline and isolation | The main screen shows free local generation. The optional studio identifies test credits. | A test network interceptor caught its deliberate probe. Guarded provider tests with dummy keys made zero fetch attempts. The local launcher disabled connected providers. | Pass for the tested paths. The checks cover application paths. They do not monitor every network interface. |
| 2. First screen | Typed a new question, selected an editable sample, pasted a script, switched between question and script, and recovered both drafts after refresh. Checked 320 and 390 CSS pixels and desktop layouts. | Blank, oversized, vague, conflicting, foreign-origin and wrong-content-type requests were rejected. Duplicate submissions returned the same owned job. | Technical pass. First-use comprehension and time to submit need participant observation. |
| 3. Prompt through playback | Submitted through the browser, watched actual job stages, returned through My videos and played a downloaded MP4. The optional studio completed a bread lesson and played its export. | Ten consecutive real encodes passed the render matrix. Production-mode HTTP tests exercised seeking, partial content, HEAD, captions, transcript, video download and replays. | Local delivery passed. A real phone and slow network still need testing. |
| 4. Learning quality | The player distinguishes samples, sourced scripts, calculations, user scripts and custom answers. Matched lessons disclose the reuse. Related reading is labeled separately from a direct source. | The frozen 30-question run and subsequent targeted checks are detailed below. The app uses a strict structured response parser and an exact fraction calculator. | **Fail for unrestricted factual accuracy.** Require two independent reviews and learner transfer tests. |
| 5. Accessibility and presentation | Checked narrow and desktop layouts, muted visuals, speed changes, timeline seeking and transcript links. The astronaut example was manually corrected using [NASA’s explanation of free fall](https://www.nasa.gov/learning-resources/for-kids-and-students/what-is-microgravity-2/). | Full FFmpeg decode checked frame counts, continuous WebVTT cues against the narration, non-silent audio and end time. Output is H.264 and AAC at 1080 × 1920, 30 fps. | Technical checks passed. Caption starts are estimated within each recording. Assistive technology and comprehension when muted remain untested with people. |
| 6. Revision and recovery | Changed a line of narration, opened the previous version, jumped to a transcript timestamp and selected an individual scene for editing. | Five unchanged voice recordings out of six were reused byte for byte. A change produces a separate export. Owner, parent and stale worker checks passed. | Pass for local versions and recording reuse. The final composite is encoded again. |
| 7. Reliability and privacy | Exercised cancellation, deletion, reloading and recovery after a missing studio run. Feedback is optional, replaceable and removable. | One hundred simulated FIFO jobs with 500 competing claims, worker interruptions, stale leases, retry exhaustion, file deletion, separate owners and hourly limits passed. The studio charged 25 test credits for a six-scene journey and an idempotent refill passed. The build privacy check caught 160 private trace entries before the fix and passed across 32 manifests after it. | Local pass. No hosted auth, real payment, external storage, provider failure or real-account refund validation. |
| 8. Release rehearsal | Walked through the main creator and optional studio. The study guide includes comparison tasks, retention questions, issue logging and transfer criteria. | `npm run verify` builds and checks an isolated optimized instance on a temporary port. `npm run report:library` reports retained jobs, voluntary ratings and time to ready. [Operating and rollback notes](backend.md). | Hold public launch. No support rotation, public monitoring, live cost study or 20-creator pilot has been established. |

## What the writing benchmark found

The test script stores the question, expected concepts, common misconception, acceptable reason to ask for clarification and a transfer question. Only the request and duration enter the writer. Twenty-five questions are answerable and five require missing information or resolution of conflicting constraints. A returned script can be incorrect. The first two rows use the smaller Qwen3 4B model. The third used Qwen3.5 9B before the calculator, reading collection and matching step were added.

| Local run | Scripts returned | Technical failures | Asked for clarification | Answered despite missing or conflicting input |
|---|---:|---:|---:|---:|
| Original 4B | 17 | 9 | 4 | 1 |
| Revised 4B | 28 | 0 | 2 | 3 |
| First 9B | 24 | 1 | 5 | 0 |

All 24 returned scripts in the first 9B run were rendered and probed. These are internal review files. They include incorrect statements and should not be distributed as lessons. For example, the model reversed three quarters and two thirds, made a grid instead of parallel strips and proposed sorting only the titles in a table. Source review also found misleading descriptions of overtones, rolling resistance and historical dates.

A later two-case test recovered the failed evaporation script and rendered a corrected fraction calculation. The original evaporation draft still had weak reasoning. Passing reading material to the model improved the instrument and rolling examples, but the model could still alter a century or misorder instructions. The app now checks whether a complete prepared lesson answers the question before asking for a rewrite. A match preserves the original narration and diagrams. A new answer is still subject to model errors. The collection was developed after seeing problems in this set. Repeated prompts are regression tests. Use fresh questions for the next blind assessment.

A targeted ten-question rerun on the revised matching path returned four custom scripts with background reading, four matched prepared lessons, one exact calculation and one request for more context. The nine videos rendered and passed the file probe at exactly 30 or 60 seconds. The remaining 20 prompts were outside this rerun. The printing, railway, folding and evaporation prompts used prepared narration. The spreadsheet answer now selects the whole table and sorts by title. The matching decision itself is a model prediction. Independently verify whether a match includes the requested example and suits the audience.

A separate question about an echo across a canyon ran through the optimized web app with no prepared lesson. Refreshing during generation resumed the existing job. The draft overstated how much sound a wall reflects and left out the travel time that makes the echo distinct. The correction follows [NCERT’s section on echo](https://www.ncert.nic.in/textbook/pdf/iesc110.pdf#page=18). The corrected script was saved in the browser and rendered as its own 28.87-second version. Playback from the fourth scene reached the end successfully. This fresh case is another reason to keep the accuracy requirement open.

A mobile-width walkthrough saved a voluntary rating and unsent narration, reloaded the tab, changed the rating, then cleared it. The cleared response was absent from storage. These were test actions and do not count as user feedback.

The reference tests check 15 sourced lessons, 30 question variants and 156 scenes across two target lengths. The four original illustrated examples are separate. The fraction test exhausts all 36,100 ordered proper-fraction pairs with denominators 2 through 20. All pairs now have exact comparisons at both durations. The 11,002 pairs with a common denominator of at most 60 also show the subdivided bars. Artwork tests additionally check supported recipe arithmetic, bounds and ambiguous quantities.

## Reproduce

Run these commands from the project root. Use a fresh report name when changing the writer, model or reference material. A benchmark exits nonzero on technical failure and retains prior checkpoints.

```sh
npm run verify
npm run test:render
npm run benchmark:lessons -- --output .vidlash/benchmark/current.json
npm run review:lessons -- --report .vidlash/benchmark/current.json
npm run report:library
```

For a limited regression use `--only s1,m1` and its own output file. The review command creates one private directory per report fingerprint, including video links, captions, the answer key and blank scoring fields. Keep the key away from learners. Compare scripts and visuals against primary sources before giving anyone a lesson. Do not include a generated answer in the matched or calculated category.

Seven retained example MP4s also passed a separate full decode. The last full media matrix produced four 30-second samples, four longer samples from 59.17 to 61.47 seconds, one 30-second revision and a supplied script lasting 27.07 seconds. The largest audio and video duration difference was under 1 ms. Measured audio duration drives scene boundaries. A separate local timing sweep over 24 earlier scripts used the native Mac speech settings. Timing results do not generalize to another voice or machine.

A pull-request workflow runs the offline checks and decodes a short script on Linux. The workflow file was added locally. The hosted runner and Linux speech engine have not been exercised here. Node 22 reports its built-in SQLite API as experimental. The free service needs a persistent writable host and its queue processes one video at a time. The test ledger in the optional studio resets on process restart.
