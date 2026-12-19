# Educational Shorts evaluation

## A repeatable improvement loop

1. Freeze the question, duration and review criteria in [shorts-cases.ts](../scripts/shorts-cases.ts). Keep the criteria out of the writer prompt. Reserve additional subjects for a generalization check.
2. Run `npm run eval:shorts` for the 48 prepared lessons: 24 topics at both lengths. Use `npm run eval:shorts -- --speech --pack .vidlash/narration` to measure real cue and scene timings. These commands work without a model. Without a matching local recording the renderer uses system speech.
3. Use `npm run eval:shorts -- --generate --out .vidlash/evals/trial-a` only when the intended local writer is configured. A new directory prevents overwriting a result. Use `--only demo,quiz,design` for a fast targeted run. For repeatable renderer comparisons, freeze the answers and rerun with `--drafts .vidlash/evals/trial-a` instead of `--generate`. Add `--render` to export videos. Each saved draft is a JSON object with the case ID, original prompt, duration and either a lesson or a refusal.
4. Look at what failed. Separate a wrong answer from a slow caption, an off-topic drawing, a missing input or a model outage. Review the opening frame and the narration together. Mute the video and check whether the drawing actually demonstrates the point. Check the final second and the answer timing in quizzes. Fix the highest-impact issue in the shared pipeline and write a regression test.
5. Repeat on the same prompts. Mix A and B order for editorial review. Reject a change that only raises the diagram count while making the explanation worse. Run the held-out set after choosing a candidate. Run `npm run verify` and `npm run test:render` before release. Use the [learner pilot](pilot.md) for genuine comprehension evidence.

Structural failures make the command exit unsuccessfully. Warnings, including rapid captions, questionable question ordering, duration drift and fallback drawings, appear separately. Each invocation writes a private JSON report. See [Mastra setup](../mastra/README.md) for optional score export.

## December 19 rehearsal

The test used the app's lesson writer through a temporary, project-scoped VisionHack Bedrock adapter with Claude Opus 5.5. No Bedrock adapter is required to run the product or replay a saved answer. Twelve questions covered quiz, history, fractions, space, physical demonstration, programming, language, design, music, perspective, data and map reading. Two requests tested missing context or contradictory counts. The additional subjects were art, condensation, cricket and geography.

| Run | Lessons on the original 12 | Clarifications on the two controls | Planned scenes on the original 12 | Blinded model preference |
| --- | --- | --- | --- | --- |
| Baseline | 9 | 2 | 0 of 42 | Reference |
| First pass | 12 | 2 | 61 of 63 | 11 of 12 over baseline |
| Second pass | 12 | 2 | 63 of 63 | 3 of 12 over first pass |
| Third pass | 12 | 2 | 63 of 63 | 6 of 12 over first pass, 11 of 12 over baseline |

Counts describe one run per condition. The same model family reviewed anonymized proposals in separate requests, with order alternated. The judge received scripts and visual instructions, without rendered footage. It missed a hazardous railway direction and sometimes judged a properly delayed reveal as premature. The baseline won the final music comparison. The added four prompts all produced lessons on passes two and three. Across 16 topics the third pass planned 84 scenes. A later ordering check flagged the shadow demonstration. A focused rerun of the demonstration, weight quiz and contrast example cleared the structural checks. The contrast script still used an awkward abbreviation for the sign. A checkmark cannot certify the wording.

The initial endpoint ceiling clipped reasoning-heavy storyboards. The first pass increased the ceiling and retained usable structured drafts. Further iterations added prediction pauses, repairs, diagram formats, targeted safety checks and reading-time budgets. The writer still needs editorial review. In particular, the rule for dangerous directions covers specific observed phrases, not all hazards. The benchmark reflects the endpoint used that day. Other writers can perform differently.

## Media checks

The same 36 prepared lessons included 194 scenes and 820 captions. The internal target was at least 0.8 seconds per cue and at most 22 characters per second. Three cues missed it originally and zero did on the rerun. Initially 67 scenes waited over three seconds to add a second diagram layer. The revised schedule had zero. These are pacing choices, not platform requirements. An earlier change is not always better if it gives away the answer.

Six selected second-pass scripts were rendered again with the updated app and Nova 2.5 Sonic recordings. One spoken contraction was expanded to match the recording. Three tracks were gently slowed without changing pitch. The clips illustrate individual fixes and are separate from the blind preference sample. Full decoding checked 1080 × 1920 H.264 at 30 fps, stereo AAC at 48 kHz, fast start, audio/video duration, pauses and 124 continuous caption cues against transcripts. Integrated loudness ranged from −16.83 to −15.93 LUFS. All six files passed. The voice remains a single narrator centered in both channels.

The reference points were [YouTube's creator interview on opening moments](https://blog.youtube/creator-and-artist-stories/youtube-shorts-deep-dive/), [upload guidance](https://support.google.com/youtube/answer/1722171?hl=en), a [one-point perspective drawing lesson](https://www.youtube.com/watch?v=W6DorjgCofY) and [NASA's explanation of free fall](https://www.nasa.gov/centers-and-facilities/glenn/what-is-microgravity/). No public upload or direct audience comparison was performed. After publication, compare [stayed to watch and average view duration](https://support.google.com/youtube/answer/9314355?hl=en) for comparable topics. Check understanding separately with a new problem. These tests apply to short English educational videos. They cannot establish parity with long-form YouTube, live footage or every teaching style.
