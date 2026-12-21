# Captions for portrait lessons

The three styles use the same narration and downloadable WebVTT transcript. Pop is the default for a new lesson or a saved request without a style.

| Style | In the video | When to choose it |
| --- | --- | --- |
| Pop | Bold uppercase lettering with a dark outline. The current word turns lime and briefly grows. | Short, emphatic phrases |
| Marker | A violet block follows the current word. Letter size and position stay fixed. | A guided read with sentence case |
| Classic | White text on a dark strip. The entire phrase stays still. | Quieter viewing, case-sensitive terms or units |

[Remotion’s caption examples](https://www.remotion.dev/docs/captions/) show several ways to distinguish the current word. These three designs use original colors, spacing and motion. The [W3C WAI transcription guide](https://www.w3.org/WAI/media/av/transcribing/#more-on-captions) recommends one or two lines and breaks at natural phrases. A reader can still see the whole group when watching muted or missing a change in color.

## What follows the voice

A new lesson records each scene, then estimates phrase boundaries using the duration and nearby quiet gaps. The lesson audio contains no per-word timestamps. Within each phrase, the renderer estimates word changes from word length and the distribution of audible audio frames. Pauses contribute little to those estimates. Unusual pronunciations, numbers and fast speech can shift the highlight away from the spoken word.

The [caption renderer](../../lib/lessons/captions.ts) passes each phrase separately to [Remotion’s createTikTokStyleCaptions](https://www.remotion.dev/docs/captions/create-tiktok-style-captions). Leading spaces separate words. The grouping windows are 1.1 seconds for Pop and 1.35 seconds for Marker. A word can extend past that window. A short final word can move back into the previous group or take a neighbor with it. If a split would show a group for less than 0.8 seconds or above 22 characters a second, the renderer keeps the whole phrase together. Those thresholds are product checks. Classic always keeps the source phrase intact. Each page ends at the frame where the next one begins.

A negation or hedge (such as "not", "can", "may" or "without") always keeps its next two words on the same page. A page never ends on a helper verb such as "does" or "is" when "not" or "never" comes next. A short qualified clause (up to 12 words and 96 characters) stays whole in phrase grouping, in the WebVTT file and in Classic captions. Pop and Marker may move the rest of it to a new page only at a comma that starts an independent clause. That means a comma before one of these:

- "but", "yet", "although", "though", "whereas", "because" or "since"
- "and" followed by a new subject
- "and" or "or" when the words that follow have their own negation
- "or" continuing a list of possibilities under a hedge

A hedge may end its two-word core early at such a comma ("A café can hurt, | since a routine changed"). A comma before a condition, time or limit never starts a page, so "but only after two weeks" and "Do not use this medicine if…" stay together. Pop and Marker pages longer than 26 and 38 characters are re-split only at those points. That keeps the text size steady instead of shrinking a whole sentence onto three rows. A clause with no safe break stays whole, even if its page then has to be smaller. Longer qualified clauses are not held on one page and still need editorial review. Words and timestamps never change.

[Changing only the style](../../lib/lessons/render.ts) copies the original audio stream and WebVTT file. A temporary mono decode supplies audio levels for the estimates. Decoding can change the estimated word boundaries slightly. If only phrase cues are available, the helper estimates relative word durations from text alone.

## Space on screen

The title, illustration and caption use separate image buffers. In a 1080 × 1920 export the drawing ends at row 1395. The caption occupies its own 524-row band below it. Text, outlines and backgrounds fit into an 832 × 192 area centered at (512, 1520), leaving 304 pixels below and extra space on the right for controls. This is a layout choice. Social apps vary in where they put their controls.

The renderer measures the visible pixels of each word, balances long lines and reserves room for the largest highlight. It scales the group together. A very long, single identifier can span two lines at a grapheme boundary. Installed fallback fonts can change the line break. Only the current page’s word images and the last rendered caption frame stay in the cache.

Run `npm run test:captions` to check the frame boundaries, simulated pauses, highlights, long text, escaping and actual RGB margins. For a visual review, play a sample muted at phone size and then listen through a question and its pause. Check that the animation stays clear of the drawing and that the answer arrives with its narration.
