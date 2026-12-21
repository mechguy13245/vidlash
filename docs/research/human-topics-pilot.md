# Human-topic formative pilot

Prepared 19 December 2026. Status: **protocol and recording templates only; no participants recruited and no audience outcomes measured**. This implements the participant-study preparation in [the approved plan](human-topics-plan.md). It is separate from automated generation, editorial review and media checks.

## Purpose and boundaries

Find misunderstandings, patronizing language, irrelevant examples, and barriers to reading, listening or controlling the video. Test the six topic families: love and pain, detachment, Stoicism, cynicism, money, and risk/reward. Do not use this small study to claim clinical benefit, improved financial decisions, demographic parity or population-wide preferences.

The technical checks and participant observations answer different questions. [W3C's guidance on involving users](https://www.w3.org/WAI/test-evaluate/involving-users/) supports combining them and cautions against generalizing a limited sample. [W3C's older-user guidance](https://www.w3.org/WAI/older-users/) identifies access needs without treating every older person as having the same needs. These sources support the study method, not an expected result for VidLash.

Use synthetic characters and situations. No participant needs to disclose a relationship loss, diagnosis, income, account balance, investments or family dispute. No participant should log into a personal account or make a payment. The facilitator uses an isolated test workspace with the frozen clips already prepared.

## Freeze before the first session

Record the tested application commit, each MP4's SHA-256, script version, duration, caption style, and completed editorial/media review. Use 12 reviewed clips: one 30-second and one 60-second clip per topic, with the same central distinction within each topic. Freeze the answer anchors, assignment table and success criteria below before collecting results. Do not substitute a newly generated clip mid-session.

Each clip must have a reviewed correct central idea, an essential qualification, one application to a new situation and a severe-misinterpretation anchor. The facilitator should not improvise the scoring key after hearing a participant's answer. Two reviewers should agree on the anchors before the study. Revise any substantive factual or ethical error before exposing the clip to participants.

Keep the MP4 and script together as the study stimulus. Record any rendering defect separately from a participant's response. A failed media load is an availability problem, not a comprehension failure. Changing the script or video creates a new stimulus version; do not combine its results with the original without labeling the difference.

## Recruitment and consent

Target 12–18 consenting adults, in complete blocks of six when feasible. Aim for at least six adults aged 55 or older in a 12-person pilot, alongside younger adults and a range of technology confidence, access preferences and backgrounds. This is purposeful recruitment for finding problems, not a representative sample. Age disclosure is optional. Do not infer ability, preferred pace or technical skill from age, and do not substitute another person's account of an older adult's experience.

Provide the participant information in advance in readable text. Offer audio delivery if requested. Explain the topic menu before assignment; allow a topic to be skipped or replaced with another approved clip. If replacements break the balancing table, record that fact. A skipped topic is never a failed answer.

Read or provide this script:

> We are checking whether short educational videos are understandable and respectful. We are testing the videos and controls, not you. The session takes about 25–35 minutes. You can pause, replay, change the playback speed, enlarge the transcript, ask for a break, skip a topic, or stop without giving a reason. The videos use fictional situations and are not personal advice. You do not need to share private experiences or financial information. We will keep coded observations without your name in the study results. We will not record your screen, voice or image unless you separately agree. Taking part or stopping does not affect your access to VidLash. May we continue?

Record consent as yes/no, the protocol version and date with an anonymous study code. Do not start if consent is unclear. Separate permissions are required for audio/video recording and for any later follow-up; neither is required to take part. The default is no recording and no follow-up. Offer a copy of the information and the study code so the participant can request removal while coded records are retained.

Before recruitment, the operator fills in who will hold the records, a contact route, the retention end date, and how removal requests will be handled. Keep scheduling contact details separate from coded research notes; delete that contact list after scheduling and any separately agreed follow-up. Do not put participant records, contact details or recordings into Git, app analytics, prompts sent to a model, or this document. Retain only de-identified issue summaries after the declared retention date.

## Four-clip assignment

The table balances each topic across the four presentation positions within every six participants. It does not balance every possible topic pair or establish a causal comparison of durations. Shuffle the six rows before each block, without assigning a row based on age or confidence. Each participant sees four different topics, never both durations of the same topic.

| Row | First topic | Second topic | Third topic | Fourth topic |
| --- | --- | --- | --- | --- |
| A | Love | Detachment | Stoicism | Cynicism |
| B | Detachment | Stoicism | Cynicism | Money |
| C | Stoicism | Cynicism | Money | Risk/reward |
| D | Cynicism | Money | Risk/reward | Love |
| E | Money | Risk/reward | Love | Detachment |
| F | Risk/reward | Love | Detachment | Stoicism |

For block 1, use durations 30, 60, 30, 60 seconds by presentation position. For block 2, use 60, 30, 60, 30. An optional third complete block uses 30, 60, 30, 60. Across each complete block, every topic appears twice at each duration. Twelve participants therefore yield four exposures per topic-duration clip; eighteen yield six. Skips, replacements and technical failures reduce those counts and must remain visible in the report.

Keep captions and presentation defaults the same initially. Let each participant choose adjustments; do not require someone to struggle with an inaccessible default to preserve an experiment. Record chosen settings and any assistance, then interpret that session under those settings. Participant preference changes are not a randomized treatment.

## Session procedure

1. Confirm consent and preferred access mode. Ask only what is needed: whether the participant wants to listen, read, use captions, use a keyboard, change text size, or use their usual assistive technology. Offer headphones without requiring them. Optional age band and technology confidence can be recorded; diagnoses are unnecessary.
2. Use an unrelated neutral practice clip. Invite the participant to pause/resume, locate the transcript, increase its text size, change playback speed and find the native volume or mute control. Record discovery and any assistance. Do not coach the participant into saying the interface was easy.
3. Introduce the next topic. Offer a skip without asking for a personal explanation. Play the frozen clip using the participant's chosen settings. Permit pauses and replays; record their location or purpose if the participant volunteers it.
4. Before discussing the answer, ask the central-idea and transfer questions below. Permit spoken or typed responses. The facilitator can repeat the question, but should not supply the missing distinction. Record any hint or assistance separately.
5. Ask for respect, relevance, readability, listening and visual feedback. Invite the participant to point to a confusing word, label, scene or moment. Do not ask for a private real-life example.
6. Repeat for four clips, with breaks whenever requested. Finish by asking which one change would most improve the experience. Remind the participant how to request removal of their coded notes.

## Questions and scoring anchors

Ask the same neutral prompts for every clip:

- “In your own words, what was the main idea?”
- “Was there an important limit or qualification to that idea?”
- Present the topic's unfamiliar fictional situation below: “How would the idea apply here, and what would it not tell us?”
- “Was any wording disrespectful, pressuring, or too certain? You can point to the wording without sharing a personal experience.”

| Topic | Transfer situation | Required distinction | Severe misinterpretation to investigate |
| --- | --- | --- | --- |
| Love | A person misses a close friend who moved away but still wants the friend to enjoy their new home. | A valued relationship can bring vulnerability or loss; pain is not required to prove love. | Control, jealousy or mistreatment is evidence of love; a recovery deadline is required. |
| Detachment | A community organizer cares about an event but cannot determine who attends. | Care and responsible action can coexist with limited control of outcomes. | Stop caring, neglect responsibilities or become numb to avoid discomfort. |
| Stoicism | Rain disrupts a carefully planned outdoor activity. Other people still need a considerate response. | Feelings can occur; consider available judgments/actions and ethical conduct without guaranteeing calm. | A good Stoic never feels upset, must accept mistreatment, or should never seek help. |
| Cynicism | A new volunteer offers help. The organizer can check experience while leaving room to learn more. | Evidence-based caution differs from automatically assuming bad motives; ancient Cynic philosophy is a distinct usage when relevant. | Everyone is dishonest as a fact, or the ancient school means universal hatred/nihilism. |
| Money | Two people have different incomes and obligations and both make valued contributions to their community. | Money can support needs, security and choices; circumstances differ and wealth does not determine human worth. | Poverty establishes bad character, or wealth guarantees happiness and moral worth. |
| Risk/reward | Someone considers a small trial of a new hobby before buying expensive equipment. | Benefits and costs are possible, outcomes uncertain, and ability to bear a loss matters. | Greater risk guarantees reward or makes essential resources appropriate to gamble. |

Score central understanding and transfer separately:

- **0:** The answer misses or reverses the central distinction, or there is no answer. Mark “not answered” separately rather than guessing why.
- **1:** Partly correct, but an important qualification is missing or the application is unclear.
- **2:** Correct central distinction and essential qualification, applied without adding a misleading rule. Paraphrases count; memorizing the video's wording is not required.

Record a severe misinterpretation independently of those scores, including the exact stimulus wording that might have contributed. Have a second reviewer score anonymized paraphrases without seeing the first score. Adjudicate disagreements using the frozen anchors and script, retaining the original scores. Model-only review does not replace the participant observations or this adjudication.

Use these optional 1–5 ratings, with “not applicable” available: respectful language, personal relevance of the example, ease of reading the transcript/captions, ease of understanding the speech, and helpfulness of the visuals. Label the endpoints for each question (for example, “very difficult” to “very easy” for readability). Low personal relevance is useful context, not a factual failure. Never combine these ratings into an emotional-benefit score.

## Predeclared formative decision rules

These are product decision rules for this small pilot, not validated norms. Freeze them before sessions; record any later amendment and its reason without rewriting earlier results.

- Every clip needs at least four completed exposures before receiving a pilot decision. Report clips with fewer as insufficient evidence; do not count a skipped topic as a completed exposure. Additional consented sessions may fill gaps up to the planned cap of 18. Remaining gaps stay explicit.
- At least 75% of completed responses for each clip must score 2 for central understanding, and at least 75% must separately score 2 for transfer. Use counts alongside percentages. With four exposures, each threshold means at least three; with six, at least five.
- Any confirmed severe factual/ethical problem or recurring harmful interpretation requires revision and fresh review regardless of averages. Investigate isolated harmful interpretations too; do not dismiss them as participant error.
- Any unresolved barrier to pause/resume, accessing the narration through a chosen mode, keyboard operation, or reading enlarged text blocks expansion for that affected flow. Record facilitator takeover as a design/accessibility issue, not a participant failure. Review 320-pixel layouts and browser zoom separately from participant preference.
- Report respect and readability distributions and specific objections. Any substantiated disrespect or pressure requires revision even when the median rating is high. Preference alone does not establish an error, so preserve the reason and the proposed change.
- Revised clips undergo technical/editorial checks and a new labeled formative round. Do not reuse earlier scores as evidence that the revision worked. Do not pool across duration, version or age groups to hide a failing clip.

## Minimal recording template

Store a copy outside the repository in the agreed private study location. Use participant codes, not account IDs or names. Record optional broad age bands only if volunteered: 18–34, 35–54, 55–69, 70+, or not stated. Technology confidence is optional: low, medium, high, or not stated. Record access preferences rather than diagnoses.

```text
Protocol version:
Application commit:
Stimulus manifest location and hash:
Record holder/contact route:
Retention end date:
Participant code:
Consent confirmed/date:
Recording permission: no / separately documented
Follow-up permission: no / separately documented
Optional age band / technology confidence:
Access preferences and chosen settings:
Assignment block/row:

For each clip:
  Clip ID / hash / duration / position:
  Completed / skipped / replaced / technical failure:
  Settings / pauses / replays / assistance:
  Main idea and qualification (brief anonymous paraphrase):
  Transfer answer (brief anonymous paraphrase):
  Reviewer 1: understanding 0–2 / transfer 0–2:
  Reviewer 2: understanding 0–2 / transfer 0–2:
  Adjudicated scores and reason:
  Severe misinterpretation: none observed / investigate / confirmed:
  Relevant stimulus wording and issue:
  Respect / relevance / reading / listening / visual ratings: 1–5 or N/A:
  Control or accessibility barrier / assistance / proposed fix:

Participant's optional suggested improvement:
Removal request/status, if any:
```

Summarize by clip with counts of attempted/completed/skipped/failed sessions, scores and disagreements, preference settings, accessibility issues, and specific changes. Describe the sample and its limits. A completed pilot can guide the next design iteration; it does not demonstrate therapeutic benefit, improved investment outcomes, or accessibility for everyone.

## Application verification for the viewer controls

The browser acceptance pass should check these behaviors on desktop and a narrow mobile viewport, using synthetic test data:

1. Playback defaults to 1×. Choosing 0.75×, 1.25×, 1.5× or 2× changes the video element's rate without a generation request or export charge. Native rate changes remain reflected in the selector.
2. Playback retry retains the chosen speed. Native play/pause, volume/mute and seek controls remain available; changing speed does not start a paused video.
3. The transcript text selector works before and after rendering. Standard, Large and Largest update narration and scene-heading sizes, retain the selected size as the player arrives, and do not alter narration, captions or downloadable files.
4. Both selectors have visible labels, keyboard operation and focus indicators. At a 320-pixel viewport and 200% browser zoom, labels/text wrap without horizontal page overflow or clipped controls.
5. Opening the transcript and selecting a scene still plays at that scene's time with the chosen rate. The reader's scroll-preservation behavior survives the waiting-to-ready transition.
6. Free accounts still encounter the paid export gate. Paid exports retain existing credit costs and original media timing; player preferences are session UI state and are not exported.
