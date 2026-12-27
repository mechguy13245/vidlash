# Video templates

The question composer shows an ordered list of playable examples. Watching a clip never replaces the prompt, submits an idea or spends credits. Select the radio directly or choose **Use this template** in the player. Pasted narration keeps the existing script workflow.

## Curating the list

Edit [the catalog](../lib/lessons/templates.ts). Give the current trend the highest positive `trendRank`. Positive ranks earn a Trending badge, zero ranks sit below them, and ties retain registry order. This is an editorial decision. No social data feed or scheduled job runs. Reordering cards leaves old jobs, drafts and the Classic default alone. A catalog update ships with the app.

| ID | Playable example | When selected |
| --- | --- | --- |
| classic | [Rainbow](../public/lesson-previews/0.mp4) | Existing writer, diagrams and caption workflow. Older requests can omit the ID. |
| story | [Stoicism](../public/template-previews/story.mp4) | Custom prompts start with a concrete action, follow a subject through a change and resolve the opening question. The writer can attach spoken cues, viewpoints and state changes in the same response. |

The Story example uses an original script, local Kokoro af_heart speech and custom phone illustrations. Try “What is Stoicism?” at 30 or 60 seconds. The five-scene preview lasts about 29 seconds. Its visual treatment is specific to that example. Other topics use reusable illustrated subjects or a presenter with timed labels. The four built-in science examples have adapted story openings and endings. Prewritten references preserve their reviewed scripts. Specialized demonstrations, calculations and prediction sequences keep their precise drawings where applicable. An unusable optional plan falls back to diagram-based direction without requesting another completion.

## Adding the next format

1. Produce an approved portrait MP4 with narration and a matching JPEG cover using owned material. Put both in public/template-previews with the same basename. Public previews must contain no private projects, account data or temporary provider links.
2. Add a stable ID to TEMPLATE_IDS and a typed catalog entry. Give it a name, sample title, extensionless preview path and rank. Never recycle a saved ID to mean a different workflow.
3. Route the ID through the appropriate author and render functions. Request and Sandbox validation use the shared list. Keep optional plans bounded and validate all labels and narration references. Keep fallback paths for old saved jobs, captions, edits and unsupported visuals.
4. Run `npm run test:templates`, add coverage for the new format and update the browser checks. Then run `npm run verify` and `npm run lesson:bundle`. On an isolated offline build, run `node scripts/quality/test-homepage.mjs http://127.0.0.1:PORT` with Playwright Core and a Chromium executable available. Check one actual render at each supported duration and verify that editing captions preserves the original narration.
5. Review locally. A new render workflow needs an updated [Sandbox snapshot](runtime-deployment.md#prepare-the-rendering-snapshot) before releasing the app. No changes to credits, checkout, data tables or provider keys are needed for these two templates.

[Reference analysis and storyboards](research/story-led-explainers.md)
