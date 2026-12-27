# Editorial motion for VidLash lessons

## Status

On December 27, 2026, the first word-timed Stoicism cut used the same highlight and camera push across scenes. The reviewer found it robotic. The second cut uses the image area above the captions for moving typography, a staged explanation, and a still closing composition. The reviewer said this was better and asked for another round of improvements before combining, merging, and deploying the work. The prototype is recorded on the local `feature/editorial-lesson-motion` branch.

## Local review cuts

| Cut | What to watch |
| --- | --- |
| [A · Standard Stoicism](/Users/mymacs/.t3/projects/arush/output/vidlash-stoicism-motion-ab/stoicism-a-standard.mp4) | Baseline with the standard parchment diagrams. |
| [B · Editorial Stoicism](/Users/mymacs/.t3/projects/arush/output/vidlash-stoicism-motion-ab/stoicism-b-editorial.mp4) | Moving typography and the page transition at 0:04–0:06, the practice diagram building around 0:15, and the quieter ending from 0:25. |

Both cuts are 30 seconds at 1080 × 1920 and 30 fps. Both decoded through all 900 frames. The original AAC narration is byte-identical, and the captions and word-timing files match between cuts. The word timings were aligned locally from the saved narration. No paid API calls were made. These checks establish playback and isolate the visual change for review. Improvement across other topics and on real phones is still unverified.

## Implementation

- The editorial layout uses the existing renderer and measured word timings. The current selector handles parchment lessons with five scenes in the order comparison, comparison, core diagram, core diagram, comparison. Its layouts cover the opening, distinction, explanation, example, and takeaway. It uses the storyboard’s existing labels and reserves the caption band. [Editorial layout](../../lib/lessons/motion-editorial.ts)
- Generic diagrams can reveal a layer on a spoken phrase when the match is unambiguous. Quizzes, specialized demonstrations, and lessons without word timings retain their established rendering paths. [Word-timed reveals](../../lib/lessons/motion-focus.ts) · [Frame composition](../../lib/lessons/media-frames.ts)
- The source skill contributed the idea of giving each beat a visual focus and timing the change to the narration. VidLash draws the revised cut with its own renderer. [Cinematic Skill](https://github.com/Moh4696/cinematic-skill/blob/main/skills/cinematic-film/SKILL.md)

## Replay

The [local replay fixture](/Users/mymacs/.t3/projects/arush/output/vidlash-stoicism-motion-ab/fixture/lesson.json) keeps the storyboard, WebVTT file, and aligned word timings together. Its `video.mp4` points to the standard cut for audio reuse. Renderer inputs and previews live outside Git. Pass the fixture directory as the parent directory to `renderLesson`, use Pop captions, and set `reuseNarration` to `true`. Render into a fresh directory in offline mode without provider credentials. [Renderer entry point](../../lib/lessons/render.ts)

Test coverage includes the reveal on the word onset, a steady final hold, caption bounds, and fallback selection. Motion and caption tests, type checking, and the local lesson-worker bundle passed for this prototype. [Motion tests](../../scripts/test-motion.ts)

The remaining review and release work is tracked in [Pending work](../pending-work.md#editorial-motion-for-short-lessons).
