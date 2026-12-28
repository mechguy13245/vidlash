# River story evaluation · December 28, 2026

This local experiment follows the [seven reference edits](story-led-explainers.md). We used the saved video files and machine transcripts in the original order. No hosted inference, paid voice, or production jobs ran. No reference footage or sound appears in the prototypes.

## Design

The original river reference builds a dam from successive failed attempts. Our new 131-word script asks whether a river can switch on a cabin light. First a wheel hardly moves, then it turns without lighting the window. We follow the shaft inside the generator, close the circuit, shut the gate, and reopen it. The window lets the viewer test the explanation without reading a conclusion.

A is the existing Story mode renderer with the new script. B retains the exact AAC, caption cues and word timings of A, and adds an illustrated river, turbine, cutaway and switch-off test. C keeps the script and drawings but speeds up local Kokoro Fenrir speech and reduces gaps between scenes. C is a pacing experiment, not the default duration setting. Each file is a local 1080 × 1920 render.

| Cut | Seconds | Approx. words/min | First five seconds active | Whole video active | Longest quiet stretch |
| --- | ---: | ---: | ---: | ---: | ---: |
| River reference | 65.5 | 190 | 100% | 98% | 0.75 s |
| Median of seven | 77.5 | 201 | 95% | 98% | 0.75 s |
| A · existing visuals | 50.9 | 155 | 10% | 15% | 8.75 s |
| First illustrated pass | 50.9 | 155 | 70% | 89% | 1.50 s |
| B · revised framing | 50.9 | 155 | 95% | 93% | 1.25 s |
| C · faster speech | 42.4 | 186 | 95% | 92% | 1.25 s |

The first pass cropped the wheel and lost the cabin during the push toward the turbine. The second pass starts pulling back earlier, keeps the window visible and adds flow at the turbine outlet. In C, inspect the generator around 19s, the first light at 31s and the gate test from 32–38s. C is the closest editorial match for pace. B leaves more time for the unfamiliar term “voltage.”

## How to reproduce the measures

From the project root run `python3 scripts/quality/story-pacing.py REFERENCE_DIR RENDER_DIR FFMPEG_DIR` with NumPy available. Use a directory with 1.mp4 through 7.mp4 and corresponding .txt transcripts, and a render directory containing lesson.json and A/video.mp4, B/video.mp4, C/video.mp4. The saved local results are in the Arush output directory under vidlash-story-eval/results.json.

We sampled four grayscale frames per second, scaled to 54 × 96, and compared the upper 67 rows. An interval counted as active if more than 3% of those pixels changed by at least 12 grayscale levels. Quiet means below that threshold, independent of sound. The threshold is a diagnostic choice. Camera moves, compression and text inside this area can all count. Speech rates include pauses and end cards. These measurements cannot establish comprehension, popularity or retention.

## Scope and next decision

The new sequence is narrowly matched to hydropower prompts in Story mode. The generic writer guidance now calls for an observable test, an incomplete attempt where appropriate, a view inside the mechanism and a return to the original test. That guidance has only been checked offline. The writer did not generate this script. More topics need independent demonstrations before claiming a general visual match. The wheel and flow are illustrative, not a calibrated physics simulation. Compare B and C with first-time viewers by pausing before the gate closes and asking them to predict the effect and explain why.
