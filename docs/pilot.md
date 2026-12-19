# VidLash usability and learning study

## Before the session

Use the optimized local build and record the build ID, model revision, device, browser version and network conditions. Assign a random participant code. Invite five people per round, rotating learners, teachers and creators. Include people who use assistive technology. Explain the study and the seven-day browser library. Obtain consent for any recordings. Use public, non-sensitive example material. Allow participants to leave at any time.

Give each person a goal without naming controls. Record first attempts before offering assistance. Pause on any privacy incident, unexpected credit change or educational error. Fix the cause before resuming that test with a new participant.

## Task sheet

| Task to read aloud | Record |
|---|---|
| Make a short explanation of a topic you want to understand. Tell me what you expect before starting. | Time to submit, mistaken clicks, predicted cost and expected result |
| Make an example about rainbows. Leave and come back while it is being made. | Recovery, first playable frame, whether they recognized the sample |
| Save the video and play it outside this page. | Download, file discovery and playback without a network |
| Watch another lesson muted. Tell me how it works. | Caption legibility, diagram meaning, comprehension and rewind points |
| Change the second scene, compare both versions and return to the original. | Unchanged scenes, confidence and time to correct |
| Stop an unfinished video, remove a completed one, then find the other videos. | Which files they expect to remain and whether those files are accessible |
| Try the advanced editor. Explain the balance before and after making a new version. | Understanding of free test credits, remake cost and failure recovery |

Ask what surprised them, what they would change, and whether they would choose the product again. Let them choose their own wording. Do not tell them what a successful response sounds like.

## Learning and release decisions

Choose an unfamiliar topic from the frozen questions in `scripts/benchmark-lessons.ts`. Capture the learner’s explanation before and after the video, then ask the transfer question. Keep the answer key hidden from participants. Two independent reviewers should check factual accuracy, relevance, audience fit, clarity and visual usefulness on a 1–5 scale. Record misleading statements and the source used to resolve each disagreement. A generated file alone provides no evidence of learning.

A formative task passes at four of five unaided completions with no critical defect. Count timeouts, refusals and abandonments. For a future seven-day pilot, recruit at least 20 new creators and a separate set of learners. Compare outcomes blind against their usual process. Use [the agreed decision criteria](product-plan.md) and report raw counts. After playback, learners may rate a lesson helpful, unclear or inaccurate. Let them skip this. They can change or clear their answer. The optional local `npm run report:library` measures retained server jobs and counts their current feedback, including a separate unrated total. Each video has at most one response. Ratings are voluntary and do not establish learning. It cannot tell you who watched or learned, and omits removed or expired jobs.

## Blank observation row

| Build | Participant code | Task | Device | First attempt | Seconds to submit | Seconds to play | Help | Outcome | Transfer answer | Issue and retest |
|---|---|---|---|---|---:|---:|---|---|---|---|
| | | | | | | | | | | |

Keep observation files private and separate from source control. Do not include identifying details, raw prompts or browser cookies in shared reports.
