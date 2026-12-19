# Educational Shorts research and release notes

**December 19, 2026.** In the [original exports](shorts-visual-audit.md), a child hearing “The shadow grows” saw an empty wall. The lamp, toy and shadow now appear together from the first frame. The change in shadow size starts with the explanation. That is the standard for a new shot. A viewer should be able to point at what changed, even with the sound off.

## December 19 product sprint

- [First-use walkthrough](creator-walkthrough.md) records 28 issues from making, correcting and downloading lessons before the [credit and export update](../credits-and-plans.md).
- [Sprint results and launch criteria](quality-sprint.md) include first-use tests, corrected lessons, export checks and study limits.
- [Draft evaluation](draft-evaluation.md) covers the 300 questions and reproducible scoring. The [fact check](lesson-fact-check.md) pairs 18 reviewed drafts with questions to test understanding.
- [Cleanup and recovery](cleanup-reliability.md) describes worker failure tests. [Shared Supabase boundaries](../shared-supabase.md) records the separate grants and remaining Auth dependencies.

## Evidence and scope

- [Attention and learning](attention-and-learning.md) uses McKinsey’s consumer survey and YouTube’s guidance to separate interest in the opening from time spent watching.
- [Short-form evidence](short-form-evidence.md) covers studies of real science posts, an educational video generator and transfer to an unfamiliar example. A view, an engagement rating and an accurate explanation measure different things.
- [Learning from video](learning-from-video.md) examines evidence for coordinating narration and movement, showing labels near what they describe, and asking viewers to predict an outcome. It includes a proposed controlled test.
- [Visual audit](shorts-visual-audit.md) identifies the exact moments the original six exports lost their subject or gave the viewer the wrong signal.
- [Caption design](captions.md) describes the three styles, Remotion grouping, estimated highlights and placement. [Refraction](refraction.md) documents the geometry for one additional subject found during browser testing.

These sources informed product decisions. None establishes an ideal cut frequency or guarantees a retention lift. No new viewer study or distribution experiment has run.

## What changed in the product

[Writing](../../lib/lessons/author.ts) now asks for the puzzle in the first sentence and a correction before repeating a misconception. [Review](../../lib/lessons/editor.ts) can request one rewrite for a late prediction or a delayed correction. An outage during that optional pass preserves the usable draft. The six controlled replays used existing scripts and recordings. They test the renderer independently of writing quality. New model output remains to be evaluated.

The [scene selector](../../lib/lessons/motion.ts) uses the lesson and the current scene. It never receives benchmark IDs. Simple flows can reveal a step when a matching phrase begins. For supported demonstrations, the renderer retains a subject across shots.

| Subject | What should be visible | What to reject |
| --- | --- | --- |
| Shadow | Fixed lamp and wall. The toy moves only after the viewer has chosen. Its shadow changes size with distance. | An answer in the poster, a missing toy, or a size change during the choice. |
| Mean and median | A single proportional axis, observed values and the computed result. | The calculation replaces the observations, the wrong value is marked, or two values collide. Crowded sets use the existing diagram. |
| Map | A fixed landmark and viewer. The sheet rotates about the viewer. | A compass replaces the map, or the sheet has already turned before the instruction. |
| Perspective | Parallel rails seen from above, equal sleepers at different distances and the two angles at the eye. | A list says “about half” without showing the smaller angle. |
| Orbit | An astronaut floats inside the cabin, gravity acts on both, and sideways travel curves around Earth. | Text suggests the absence of gravity or the boots rest on the floor. |
| Movable type | Mirrored letters stay in place while new pages appear. One setup is divided across copies. | Rebuilding the type for every sheet or equating cost with the price a buyer pays. |
| Refraction | Light crossing an air–water boundary. In the pencil example the apparent tip sits closer to the surface. | A generic time icon, reversed bending, or a sightline presented as a physical ray. |

Other topics can still use layered illustrations and general diagrams. A script edit can change which treatment applies. The [frame compositor](../../lib/lessons/media-frames.ts) gives titles, artwork and captions separate pixel regions for every treatment. The poster comes from the actual opening frame. A caption change reuses the lesson, original AAC stream, subtitle file and timing. The new version redraws the visuals with the installed renderer.

## Review record

**Controlled replay.** Six lessons used the same 32 scene recordings as the originals. The resulting AAC streams matched the corresponding baseline files byte for byte. The old subtitle-only check found no fast phrases among 124 WebVTT cues. Inspecting the actual on-screen groupings exposed 22 fast groups in the first attempted split. After regrouping, all 140 displayed groups passed the local speed checks. A separate timing sweep applied every style to all six recordings, yielding 159 Pop, 143 Marker and 124 Classic groups. Word changes are estimates within a phrase.

**Shadow spot check.** In the 30-second controlled replay the prediction ends at 15.467 seconds. The silhouette was already present at zero and remained small at 15.35. Its dark area on the wall had started growing at 15.80 and reached the larger size by 16.65, before the phrase ended at 16.80. When the toy returned to the wall, the shadow shrank again.

**Two additional edits.** The new writing checks flagged two older scripts. For review we recut the existing audio at pauses. The shadow quiz removes a repeated description and asks the spoken question at 8.80 seconds. The orbit cut drops the misleading premise and the sentence refuting it. Its 26.73 seconds fall just outside the 10% tolerance for a 30-second request. We kept the shorter cut for editorial comparison. These manual edits are separate from the automated replay.

**Playback and layout.** Decoding the six replays and two alternate edits checked 8,806 frames. All passed the caption margin check at a 270 × 480 viewing size. The originals exported at 1080 × 1920, 30 fps with H.264 video and stereo AAC at 48 kHz. All eight WebVTT transcripts matched their spoken scripts. Audio and video durations agreed within 50 ms. This checks media integrity and space within the video. Instagram and YouTube interface controls still need real-device checks.

Chromium exercised a real style change, reload and previous-version navigation. Chromium and WebKit layout checks covered 320 through 1,280 pixels. Firefox could not run with the installed automation version. A pasted script about light incorrectly received a generic clock, leading to the additional refraction treatment.

## Reproduce and decide

1. Run `npm run verify` for build, offline integration and release checks. Run `npm run test:render` on a machine with local speech for the video matrix and audio reuse.
2. Run `npm run eval:shorts` for structural review. For an existing private test set use `npm run eval:shorts -- --drafts <draft-folder> --pack <voice-folder> --only story,myth,demo,everyday,data,howto --render --captions rotate --out <new-folder>`. Alternatively select `pop`, `marker` or `classic`. A replay needs the original local files. Scripts, audio and rendered media stay outside Git.
3. Run `node --import tsx scripts/check-lesson-captions.ts <new-folder>/*/video.mp4` on portrait lesson exports. It checks every frame for visible caption pixels and overflow at phone resolution. Run `npm run test:captions` for text layout and timing. The [evaluator](../../scripts/eval-shorts.ts) reports subtitle cues and visible groups separately. First graphic change is a timing diagnostic. Ambient motion can satisfy it without explaining anything.
4. Check the first frame, the moment of the spoken claim and the final frame. Look for a premature answer, an incorrect illustration or a disappearing subject. Test a new prompt outside this set.
5. Use the [pilot protocol](../pilot.md) with actual learners. Randomize the order of clips and ask for a prediction in a changed example. Record the explanation before showing the correct answer. Score the prediction and the reason separately. Track early swipes, completion and learning independently.
