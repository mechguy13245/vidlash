# VidLash product walkthrough

This records an earlier walkthrough. See [UX fixes and release verification](research/ux-fixes-verification.md) for the later 28-issue pass and current credit behavior.

19 December 2026 · Local macOS build · Release decision **Ready for a founder walkthrough. Public release remains open.**

The primary task is to ask a question, understand the explanation and leave with a video worth sharing. A returning creator also needs to find, correct and download it without losing an earlier version. These were hands-on browser and automated checks using an isolated test library. No recruited participants were involved. The browser ran at desktop, tablet and phone widths including 1,366, 1,280, 768, 375 and 320 pixels. Screen sizes were simulated. Coverage varied by size.

## What happened in the browser

| User task | Actions and observed result |
| --- | --- |
| Find the first step | Opened the empty library, used New video, tried the four question cards and all 14 sourced questions. Each sourced question filled the editor, moved focus to it and updated the source notice. |
| Start with a question | Switched between 30 and 60 seconds and between a question and a pasted script. The question and duration survived the switch. A new 60-second question about a spoon in tea ran through the temporary writer and finished in the library while browsing elsewhere. |
| Bring a script | Used an optional title, omitted it, tried a two-character title and a multiline script. Reloading restored the title and narration. The invalid short title now has a visible explanation. |
| Check progress and cancel | Opened Stop and remove, chose Keep making, reopened the dialog and confirmed with Tab and Enter. The unfinished item disappeared and the other videos stayed. |
| Learn from the result | Played the six transcript jumps, opened related reading, selected an individual scene for editing, and verified that playback stopped. Checked that the MP4, text and WebVTT links returned nonempty attachments of the correct type. |
| Improve a result | Requested a straw in water in place of a spoon in tea. Separately edited a title and spoken paragraphs. Both paths created a new version. Previous version and the numbered links returned to the expected videos. |
| Give feedback | Chose Helpful, Unclear, Inaccurate and then the selected option again. The single selected rating changed and then cleared. HTTP tests checked ownership and replay. |
| Find and discard work | Reopened a running job from My videos. Cancelled a deletion, then deleted the test revision. Its parent was retained. A missing watch link gave a path back to the library. |
| Recover from errors | Conflicting scene counts were rejected without a render. A vague prompt failed with a clarification. Editing that failed prompt and choosing Try again made a playable rainbow lesson. On the optimized build, stopping the server mid-submission produced one Retry action. Restoring the server and retrying added exactly one job. |
| Use the studio on a phone | Opened and closed the menu, tested Escape and focus return, added 50 test credits, followed the free creator link, changed length, tried all four initial topics and the five stage links, edited the project title and scene fields, then removed and inserted a scene. Tested cancel and accept on replacement and reset. |
| Finish an advanced edit | Built illustrations, rendered, rewrote the script, updated changed assets and remade a 30-second video. Reloading during the remake resumed progress. View video focused the finished player. An empty added scene blocked generation until filled. |
| Navigate on desktop | Collapsed and expanded the sidebar. Exercised zoom in, zoom out, fit view, the five new stage links and View video. The final player went from a small overview to approximately native size. |
| Avoid an account dead end | Checked empty and malformed email validation without submitting credentials. The local build now returns direct login, signup and account links to the creator, retaining only the requested topic. Connected sign-in was not tested. |

## Changes driven by the walkthrough

- **Prevent lost work.** Confirm removal of populated scenes and full script replacement. Put keyboard focus in a newly inserted field or the nearest remaining scene. Prevent edits while the writer replaces a script.
- **Keep the next action clear.** The mobile menu contains keyboard focus, Escape returns it to the opener and switching to desktop closes the menu. Desktop step navigation zooms into the chosen panel. The finished state opens the player. Controls that cannot start work during a render are disabled.
- **Make errors recoverable.** Preserve the draft on a dropped connection and show one recovery action. Tell creators why very short questions and titles cannot be submitted. Avoid nonfunctional account forms in the offline build.
- **Make the lesson readable.** Raised the caption area above the native controls, improved zoom button contrast, paused playback on edit, and added same-scale ruler diagrams for unambiguous whole millimeter or centimeter comparisons from 1 to 20. Mixed units and ambiguous amounts fall back to the ordinary comparison.

## Failure and recovery checks

A loopback test server injected failures into the app in an isolated browser library. The tests exercised actual browser controls, keyboard confirmations and saved drafts. They did not involve recruited users. The phone checks used simulated viewport widths, including 320, 375 and 390 pixels.

| User action | Failure tested | Observed recovery |
| --- | --- | --- |
| Make a video | HTTP 400, 401, 403, 404, 409, 413, 422, 429, 500, 502, 503, 504 and a malformed 200 | All 13 kept the question intact and hid the injected server details. The message appeared under the composer at 320 px. |
| Submit and stop | Dropped connection, followed by a lost response after the server had accepted the job | Retry recovered the existing job. A failed cancellation kept it visible. Confirming again removed the unfinished job. |
| Edit a lesson | Too-short title, a 2,020-character script, unsupported speech commands, 21 paragraphs, conflicting step counts and a missing scene | The form retained the text, displayed the excess character count or gave a correction. A rejected revision left the original playable. |
| Open saved work | Malformed library, expired watch link, broken URL and failed deletion | Retry restored the library. Missing destinations linked back to working pages. Failed deletion preserved the entry. |
| Play and download | Missing MP4, failed transcript request and a JSON response for captions | Retry restored playback. The page stayed open and subsequent downloads returned the MP4, text and VTT files. |
| Give feedback | Failed save | Retried successfully, switched between ratings and cleared them. |
| Write a Studio script | HTTP 400, 401, 403, 409, 413, 422, 429, 502, 503 and malformed 200 | The first script failure returned to the populated prompt with an inline message. Retrying the same bread prompt yielded an editable script. |
| Edit and export | Blank scene, long heading, stale media, changed asset cost and failed render submission | The invalid field blocked generation. Updating one changed scene restored the export. A new 30-second video played and downloaded. |
| Refill test credits | Malformed reply and a lost response after the grant | A retry changed 25 to 75 with a single grant. No real payment occurred. |

`npm run test:ui-states` covers the reusable validation and request logic with a simulated network. The table records the separate browser exercise.

## Writer and video checks

The temporary writer was Claude Opus 5.5 through VisionHack Bedrock. Twelve prompts covered science, everyday mechanisms, history, arithmetic, misconceptions, missing context and conflicting instructions. Ten produced lessons and two asked for clarification as intended. A separate Opus pass over the ten scripts and their diagram instructions flagged four for minor revisions. After updating the guidance, a new generation and review of those four cleared the seasons and eclipse issues. The printing-cost explanation still needed more precise cost distinctions and the ruler narration could be heard ambiguously. Model review is an editorial signal. It cannot establish factual accuracy or learning outcomes.

The first five founder review films used original, topic-specific Remotion animations and 28 spoken clips from Nova 2 Sonic on the same account. The recorded text matched the scripts after normalizing punctuation, case and spacing. All five files passed a complete decode, H.264/AAC stream and timing checks, scene frame inspection and WebVTT continuity checks. Audio and video durations differed by less than a millisecond in the probes. A separate replay of the lemonade film used the included recording with the provider disconnected.

## Voice comparison

The ordinary app uses a vertical diagram renderer. The original walkthrough used the system voice. A second pass used the VisionHack account in us-east-1 to prepare Nova 2.5 Sonic recordings. The temporary tooling checked every returned transcript against the intended words, ignoring capitalization, punctuation and spacing. A transcript match does not establish correct pronunciation. The five new review films use Matthew, Tiffany, Amy, Kiara and Olivia in order. Their 28 clips were edited to match the new scene timings. All five MP4 files decoded and passed the frame, stream, caption and timing checks. Integrated loudness was between −16.53 and −16.49 LUFS, with true peaks below −1.4 dBTP.

The installed pack contains 72 Tiffany recordings covering both lengths of all four example questions and the seven walkthrough scripts. The browser rendered and downloaded a 30-second bread example with all six source recordings verified against the pack. A separate request to the optimized local server returned 59.87 seconds for the longer rainbow example. The seven refreshed walkthrough exports decoded and passed timing checks. The original and new bread videos have identical transcript text.

The app has no Bedrock runtime requirement. A changed script needs a complete set of matching clips to use the prepared voice. Otherwise it uses the system voice offline. The optional direct ElevenLabs path was tested with synthetic PCM and simulated provider failures. No request was made to the live ElevenLabs speech API.

## Verification and remaining work

- `npm run verify` passed lint, type checking, offline provider guards, lesson and studio tests, the optimized build, 32 production trace checks and release HTTP tests. The suite exercised 100 FIFO jobs, 500 competing claims and 11,002 ordered fraction comparisons.
- `npm run test:render` passed all ten local renders, covering the four sample topics at both lengths, a revision and a supplied script. The revision reused five unchanged voice recordings.
- Before public release, run the [learner pilot](pilot.md) and independent subject reviews. Check screen readers, physical phones, Safari and real customer environments. Validate authentication, payment, connected media controls and hosting against their actual services when enabled. No live payment, external sign-in, upload, deployment or connected media workflow was exercised here.
