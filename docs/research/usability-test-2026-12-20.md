# First-use usability test: creator persona

20 December 2026. One moderated walkthrough by a model tester acting as the primary creator persona (a design-conscious creator who makes short "big idea" videos about relationships, money and philosophy for an audience that includes older adults). This is a heuristic product review, not participant research.

**Build:** offline production build of `1ab30d7` at `http://localhost:3001`, private browser profile, desktop 1280×800 and iPhone 12 Pro 390×844. The offline build uses the small local writer; hosted script quality is measured separately in the [Bedrock evaluations](human-topics-implementation.md). Sign-in, real checkout and hosted rendering are production-only and were not exercised here.

**Journey:** landing → example video → video options → a human-topic question → waiting → failure → retry → finished video → script → edit → plans → My videos → Advanced Studio → mobile → 404/pricing URL → link-preview metadata.

## Critical

| # | Finding | Evidence | Fix |
| --- | --- | --- | --- |
| C1 | A natural human question failed with a misleading error. | "Why does it hurt when an old friendship slowly fades?" missed the human-topic contract, went through the science/math writer and failed after ~51 s with "The numbers or explanation didn't check out", although it contains no numbers. | **Fixed in `1ab30d7`:** fading, drifting, losing touch and emotional "it hurts when my friend…" now route to the human path; failures without quantities use the neutral review message. |
| C2 | Failure never says the credits came back. | Credits went 30 → 0 → 30 silently; the page only says "Video unfinished". A new user assumes the free credits are gone. | Show "No credits were used for this attempt" when the server refunded the charge. |
| C3 | The finished custom video looks far plainer than the showcase. | Examples are rich illustrations; the custom result is dark-blue cards with a yellow pill and numbered circles. One branch showed a stray "02" with no "01". | Remove stray fallback numbering; give core/flow diagrams consistent iconography and warmer human-topic styling; set expectations near the examples. |
| C4 | No hook in human-topic scripts. | First line: "Losing a friend often disrupts the daily habits…". Short-form viewers decide in the first two seconds. | Ask human-topic scripts to open with a recognizable moment or question, then answer it, without losing qualifications. |
| C5 | Shared links have no preview. | No `og:*` or `twitter:*` tags, no preview image. A link posted on X renders as bare text. | Add Open Graph/Twitter metadata and a branded preview image. |

## High

| # | Finding | Fix |
| --- | --- | --- |
| H1 | The landing page doesn't say what you get. "What do you want to learn?" reads as a study app; no mention of vertical video for Shorts/Reels/TikTok and no output preview. | Add a one-line promise under the headline and a compact "what you get" strip (vertical video · narration · captions · diagrams). |
| H2 | Pricing fine print and a trust warning sit under the input before any value ("Custom answers may lack sources", "$5.00", "Text exports cost 1 credit"). | Replace with one short line and a "How credits work" link to the plans; state the source policy positively and truthfully. |
| H3 | The wait screen is a small spinner, one stage label and empty space for 50–75 s. | Show the steps with progress (script → checks → scenes → narration → animation), a typical-duration hint, and a vertical skeleton frame with a gentle shimmer; respect reduced motion. |
| H4 | Mobile CTA with 0 credits is pink-on-pink and looks disabled; the header shows a bare "0". | Give the zero-credit CTA full contrast, keep disabled styling only for an empty prompt, and label credits on mobile. |
| H5 | `/pricing` is a 404; plans exist only in a modal. | Add a public pricing page using the same plan data. |
| H6 | Clarification copy for missing material is generic ("Please give a specific topic…") even when the user referred to a message or letter VidLash can't see. | Use the existing material message when the request refers to unseen material. |
| H7 | Human-topic content issues from the blind review: prescribing one way to "let go", a rule tied to age ("At sixty-three…"), unacknowledged feelings (fear of missing out), hedged answers to yes/no premises, caregiving examples that default to women, clinical phrasing ("compatible with feeling sad"). | Tighten authoring guidance; re-check with Bedrock. |

## Medium

| # | Finding | Fix |
| --- | --- | --- |
| M1 | Internal IDs (`#e85a04ed`) in user-facing metadata. | Hide from the visible line; keep in accessible labels where needed for disambiguation. |
| M2 | "Unverified. Check facts against the related reading." is alarming and vague. | "AI-written. Review before sharing" with the reading link. |
| M3 | Retention copy ("Return to My videos in this browser within 7 days") reads as a threat during the wait. | Move retention to the finished page and My videos, phrased as "Saved for 7 days — download to keep a copy". |
| M4 | Advanced Studio and the Creator look like two products (sidebar vs top bar, "explainer"/"lesson"/"video", different titles and button shapes). The ↗ icon on "Advanced studio" suggests leaving the site. | Consistent naming ("video"), one title format, internal-link icon, aligned button styles. |
| M5 | Caption size jumps when a long protected clause becomes one 3-line page. | Cap protected-clause pages so Pop captions keep a consistent size. |
| M6 | Example thumbnails are landscape while every output is 9:16. | Show vertical previews. |
| M7 | The in-page preview is 360×640 and looks soft on high-density screens. | Raise preview resolution while keeping the watermark. |
| M8 | The 404 page uses a light heading unlike the rest of the product. | Match heading styles. |
| M9 | No footer (pricing, contact, policies). | Add a minimal footer with existing destinations only. |

## Decisions for the owner (not changed by this test)

- **Price points.** Entry is $99/month; comparable creator tools start around $20–40/month. A creator tier would widen adoption but changes agreed pricing and billing.
- **Revision cost.** Any change costs the same 30 credits as a new video, which discourages iteration.
- **Free export.** No way to export or share the first video without a paid plan.
- **Retention.** Videos are kept for 7 days even in an account.
- **Sharing.** No share link or direct posting.
- **Speech pace.** 30-second scripts often need fast system-voice rates; test comprehension at default and 0.75× in the pilot.

## Implemented (20 December 2026)

Every finding above was changed on `research/educational-shorts`. Owner decisions: keep $99 / $499 / $999, and charge 5 credits instead of 30 for a caption-style-only version. All other prices are unchanged.

| # | Change | Commit |
| --- | --- | --- |
| C1 | Relationship endings and "it hurts…" questions use the human-topic path, as do other everyday phrasings without the topic word, such as "loved", "so attached to my things" and "take chances". Failures without numbers say "Couldn’t write an answer that passed review." | `1ab30d7`, `9179a13`, `ebefdab`, `0e04231` |
| C2 | "No credits were used for this attempt" appears only when the store recorded the refund of that job's own charge. The plans dialog and pricing page add "Failed ideas are refunded automatically." | `9e8d730`, `2e82541` |
| C3 | Diagrams number only real steps, so no stray "02". Other nodes get a matching icon or a neutral mark, including 14 human-topic icons. Custom videos still use diagrams; the examples use illustrations. | `80af751` |
| C4 | Human-topic scripts open with a recognizable moment or question. Yes/no premises get a plain "No" first. | `e2d0a4c` |
| C5 | Open Graph and X cards, a 1200 × 630 share image, an apple touch icon and a manifest. | `9e8d730` |
| H1 | A one-line promise (vertical narrated video for Shorts, Reels and TikTok) and a "what you get" strip. | `9e8d730` |
| H2 | One cost line with "How credits work". The review line now reads "Custom answers are checked by automated review and link sources when available." | `9e8d730` |
| H3 | The wait screen shows six steps (script, checks, scenes, narration, animation, saving), a 9:16 shimmer frame and a hedged time hint. It also says "You can leave this page" and honors reduced motion. | `9e8d730` |
| H4 | With a valid prompt and no credits, the button is a full-contrast "View plans". Only an empty or invalid prompt looks disabled. Phones show "0 credits". | `9e8d730` |
| H5 | A public `/pricing` page built from the same price list, added to the sitemap. | `9e8d730` |
| H6 | A question about a message, letter, card, post or voice note that VidLash cannot see gets the material message, including "I pasted it below" with nothing below. The message now names attachments, images and voice notes. | `e2d0a4c`, `8dd77dd`, `ebefdab` |
| H7 | Authoring guidance now asks for options rather than a single prescription, and says circumstances decide, not age. It also asks for acknowledged feelings, varied genders and backgrounds, and warm plain wording. These were re-checked with Bedrock; see [round 3](human-topics-implementation.md#round-3-20-december-2026). | `e2d0a4c` |
| M1 | No internal IDs on visible metadata lines. | `9e8d730` |
| M2 | "AI-written — review before sharing", with the reading link. | `9e8d730` |
| M3 | "Saved for 7 days — download to keep a copy" on finished videos and in My videos, not on the wait screen. | `9e8d730` |
| M4 | Advanced Studio uses "video" throughout, the same title format, an internal-link icon and matching buttons. | `2437d5b` |
| M5 | Pop and Marker pages keep a steady size and break only where the meaning survives (see [captions](captions.md)). | `80af751`, `2e82541` |
| M6 | Vertical 9:16 example thumbnails that match each video's first frame. | `9e8d730` |
| M7 | The watermarked preview is 720 × 1280. Hosted renders need the new cloud runner snapshot, which passed acceptance. | `80af751` |
| M8 | 404 and error headings match the rest of the product. | `9e8d730` |
| M9 | A minimal footer that links only to existing pages. | `9e8d730` |

Checks: the full `npm test`, the release and render suites, lint and TypeScript all passed. So did the browser checks for watch, home, crawlers, Studio and the full journey at desktop and phone widths. A second persona walkthrough was also completed. It covered the new home page, the wait steps, a library match, the plans dialog, MP4 and WebVTT downloads, a 60-second Stoicism video and a 5-credit Classic version. A scene-change request was covered by automated tests only.

Still open for the owner: free export, retention beyond 7 days, share links, a voice better than eSpeak, a comprehension test of speech pace, and a lower-priced creator tier if pricing changes later. Illustrated custom scenes like the examples would need image generation. The app's optional fal.ai image path is not used in production, which draws diagrams.

## What worked

Clear single input; well-designed caption style previews; clean, honest plans modal; fast example playback; transcript with per-scene play/edit; playback speed and transcript size controls; refunds on failure; friendly 404 actions; mobile layouts without overflow.
