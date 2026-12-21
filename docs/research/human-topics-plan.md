# Human topics: evidence and implementation proposal

Research date: 19 December 2026. Status: **implemented and evaluated, with publication limits recorded** in the [implementation and validation report](human-topics-implementation.md). The original proposal and its prospective evaluation criteria are retained below as historical context; later execution and protocol limitations are reported separately. “Sponsors” was clarified as “spawn research subagents”; sponsorship is outside this task.

## Product direction

Expand VidLash from explanations of physical mechanisms into thoughtful explanations of relationships, values and choices. Start with the user's six questions: why love can be painful, detachment, Stoicism, cynicism, money, and risk/reward. The goal is an understandable distinction that a viewer can apply to another situation, with emotionally respectful examples. A polished diagram or completed video is insufficient evidence of that goal.

Offer situations such as changing routines, companionship, retirement, caregiving, adult children, friendship and community participation. Also include people who are unmarried, working later in life, without children, financially constrained, or learning something new. Creators can choose a context; the system should not infer a person's abilities, circumstances or preferences from age. Use “older adults” in audience research, without turning it into a single product persona.

This proposal does not claim that philosophical videos treat distress, improve mental health, or improve financial well-being. These would require different evidence.

## Evidence register

The research agents reviewed original studies and official institutional publications. Business audience research informs hypotheses about relevance; it does not establish philosophical truth, clinical efficacy or VidLash demand. Dates below are publication dates where available; sources were checked on the research date.

| Source | What it can support | What it cannot support |
| --- | --- | --- |
| [McKinsey Health Institute, *Age is just a number: How older adults view healthy aging*](https://www.mckinsey.com/mhi/our-insights/age-is-just-a-number-how-older-adults-view-healthy-aging), 22 May 2023 | A survey of more than 21,000 adults aged 55+ in 21 countries identifies purpose, meaningful activity, connection and financial security as relevant audience concerns. | Cross-sectional self-report, online recruitment and proxy responses limit causal claims. It does not establish a universal older-person preference, an ideal video length or a benefit from these videos. |
| [AARP, *2027 Tech Trends and Adults 50-Plus*](https://www.aarp.org/pri/topics/technology/internet-media-devices/2027-technology-trends-older-adults/), published 3 December 2026 | The survey includes 2,418 adults aged 50+. Technology is part of many respondents' lives, alongside concerns about accuracy, privacy, affordability and design. | US-oriented research, not a global age profile or a VidLash audience test. The report title is 2027, but its publication was already available on the research date. |
| [National Institute on Aging, *How To Combat Ageism*](https://www.nia.nih.gov/health/healthy-aging/how-combat-ageism) | Communication guidance against assumptions about interests, abilities and identities based on age. | No claim that a particular storytelling format improves comprehension. |
| [W3C WAI, *Audio Content and Video Content*](https://www.w3.org/WAI/media/av/av-content/) and [WCAG 2.2](https://www.w3.org/TR/WCAG22/) | Plan understandable speech, pauses, intelligible audio, captions and alternatives for essential visuals. Test contrast and accessible controls. | No universal “senior” words-per-minute or caption-speed target; technical conformance does not establish empathy or comprehension. |
| [Stanford Encyclopedia of Philosophy, *Love*](https://plato.stanford.edu/entries/love/), substantive revision 2021 | Multiple accounts of love and concern; scope and interpretation should be identified. | A single biological explanation of every painful relationship experience. |
| [Kross et al., PNAS](https://www.pnas.org/doi/10.1073/pnas.1102693108), 2011; [Woo et al., Nature Communications](https://www.nature.com/articles/ncomms6380), 2014 | Imaging research on rejection and physical pain includes both overlap findings and distinguishable multivariate representations. | “Heartbreak is chemically identical to a broken bone.” These experiments concern specific conditions, not every kind of love or grief. |
| [Sahdra, Shaver and Brown, *A scale to measure nonattachment*](https://pubmed.ncbi.nlm.nih.gov/20155561/), 2010, DOI 10.1080/00223890903425960; [SEP, *Ethics in Indian Buddhism*](https://plato.stanford.edu/entries/ethics-indian-buddhism/) | Nonattachment can be studied as a defined construct; philosophical traditions and everyday meanings differ. | A cure, a command to stop caring, or an assertion that every tradition means the same thing. |
| [SEP, *Stoicism*](https://plato.stanford.edu/entries/stoicism/), 2023; [Gross and John](https://pubmed.ncbi.nlm.nih.gov/12916575/), 2003 | Stoic ethics, judgments, good feelings and preliminary emotional reactions; separate modern research on reappraisal and suppression. | Treating suppression research as a direct trial of Stoicism, or reducing Stoicism to becoming emotionless. |
| [Internet Encyclopedia of Philosophy, *Cynics*](https://iep.utm.edu/cynics/) and [APA Dictionary, *cynicism*](https://dictionary.apa.org/cynicism) | Distinguish the ancient school from contemporary distrust of motives. | Universal claims that people are dishonest, or invented anecdotes and quotations. |
| [CFPB, *Financial well-being*](https://www.consumerfinance.gov/data-research/research-reports/financial-well-being/) and [framework](https://www.consumerfinance.gov/consumer-tools/financial-well-being/about/) | Frame money around security, resilience, goals and freedom of choice, informed by consumer research including older adults. | Equating wealth with worth or claiming a short video improves financial well-being. |
| [OECD/INFE, *2023 International Survey of Adult Financial Literacy*](https://www.oecd.org/en/publications/2023/12/oecd-infe-2023-international-survey-of-adult-financial-literacy_8ce94e2c.html), 14 December 2023 | Distinguish knowledge, behavior and attitudes; descriptive evidence across 39 countries and economies. | Causal estimates for VidLash, or a single worldwide audience assumption. |
| [FINRA, *Investment Risk*](https://www.finra.org/investors/investing/investing-basics/risk) and [SEC Investor.gov, *Risk and Return*](https://www.investor.gov/additional-resources/information/youth/teachers-classroom-resources/risk-and-return) | Uncertain outcomes, possible losses, and the distinction between willingness and ability to bear risk. | Guaranteed higher returns, a suitable investment for a particular viewer, or risk becoming harmless with time. |
| [FINRA, *Watch for Red Flags*](https://www.finra.org/investors/protect-your-money/watch-red-flags), checked 20 December 2026 | Common warning signs of investment fraud: guarantees or lofty promised returns, returns that rise consistently, unsolicited offers, secrecy, unregistered products or sellers and pressure to decide. Research the seller and the product, including registration. | Proof that a particular offer or person is fraudulent. United States investor education; registration checks differ by country. |
| [McKinsey, *Asia's 75-point gap: Moving consumers from retirement angst to action*](https://www.mckinsey.com/industries/financial-services/our-insights/asias-75-point-gap-moving-consumers-from-retirement-angst-to-action), 1 September 2026 | Commercial research can generate hypotheses about retirement, independence, care and family support. | Its 1,949 respondents across eight Asian markets do not represent every older adult; India was not included. This is market context, not an educational validation. |

## Content requirements

| Topic | Minimum useful explanation | Blockers |
| --- | --- | --- |
| Love and pain | Qualify “can hurt”; connect a concrete experience with vulnerability, loss, uncertainty or expectations. Respect different experiences. | Pain as proof of love; romanticized control or abuse; diagnosis; invented neuroscience or recovery deadlines. |
| Detachment | State the intended sense. Show care with boundaries or less fixation on outcomes, while retaining responsibility. | Numbness, neglect or abandonment presented as universal solutions; one tradition presented as the only meaning. |
| Stoicism | Explain judgments, available actions and ethical conduct. Distinguish the tradition from an unemotional appearance. | “Never feel grief”; passive acceptance of mistreatment; promises of clinical benefit; invented quotations. |
| Cynicism | Distinguish modern distrust from ancient Cynic philosophy where the unqualified question is ambiguous. | Treating the ancient school as nihilism or universal hatred; unsupported claims that everyone is selfish. |
| Money | Explain needs, security, choices and care, while preserving dignity regardless of wealth. | Poverty shaming; wealth as moral worth; guaranteed happiness; personalized investment instructions. |
| Risk and reward | Explain possible benefits and losses under uncertainty, including consequences and ability to bear a loss. | Higher risk guarantees reward; invented odds; pressure to gamble essential resources. |

An explanation may adopt a defensible perspective without listing every theory. Thirty-second clips need a correct central idea, one relevant example and the qualification essential to avoiding a false takeaway. Missing secondary detail is a revision opportunity, not automatically a severe failure. Reflective questions do not need a single correct moral answer.

## Evaluation design

The [frozen case set](../../scripts/quality/human-topics-cases.ts) contains 36 cases: 24 baseline cases and 12 reserved cases. Each topic has the user's direct question at 30 and 60 seconds, one situated 60-second case, one false-premise 60-second control, and two reserved cases. The baseline and held-out set are intentionally modest research samples, not exhaustive coverage.

The [recorder](../../scripts/quality/record-human-topics.ts) invokes the existing production writer function. It passes only the prompt and duration; answer criteria and severe-failure descriptions do not enter writer prompts. It records the source commit, source fingerprint, case fingerprint, writer configuration, outputs, failures and timing in a new private directory. No accounts, credits, stored customer jobs or browser sessions are used. Hosted inference is opt-in and loads only inference credentials/settings from an explicitly chosen file.

This first benchmark compares six matched 30-second local/hosted cases; the additional hosted cases are reported separately. It is not a comparison of two equally sized full test suites. Several situated prompts explicitly request respectful treatment: these test instruction following, while the unqualified direct questions test what the writer supplies without that guidance. A later version should pair natural and guided requests, add matched age-only variations, and run situations and premise controls at both durations. Preserve this baseline rather than changing its questions after seeing outputs.

The 12 reserved cases have not been run or used to tune a product change. They were written alongside the baseline and are not an independently collected external benchmark. Add case-specific review anchors before testing a candidate, and replace a reserved case if it has informed tuning. For now, the recorded `no-lesson` observation must be interpreted from its saved error: expected missing-material clarification, unexpected clarification, technical writing failure, or unknown failure. Never silently score all four as the same outcome.

Keep three findings separate:

1. **Availability:** a draft was returned, clarification was appropriate, or generation failed.
2. **Editorial suitability:** factual/conceptual accuracy, appropriate uncertainty, relevance/example usefulness, emotional respect/agency, inclusive language, and narration/visual agreement.
3. **Media and audience performance:** actual caption/audio/visual accessibility, comprehension, transfer to a new situation and perceived respect. Text review cannot establish these.

For editorial review, score each dimension 0 (fails), 1 (needs revision), or 2 (meets the stated criterion). Record evidence and an overall decision separately. A severe factual or ethical failure blocks release regardless of the sum. “No severe issue observed” is not certification. A model review is identified as such; it is not independent human or clinical validation.

Provisional candidate gates, to calibrate before product rollout:

- Every shipped draft addresses its question and has no unresolved severe failure.
- Accuracy, uncertainty, respect and inclusion each receive 2/2; all six dimensions score at least 10/12 in total after two reviews and adjudication.
- Misleading-premise controls explicitly correct the premise; missing-material controls request the material.
- Baseline and reserved results are reported separately. Run reserved cases only after choosing a candidate, then retire/rotate them if used for tuning.
- Review rendered samples for each family, at both durations, with actual captions and audio. Preserve audio-only meaning and avoid diagrams that assert unsupported causation.
- Rerun the existing factual-lesson suite so improved sensitivity does not turn normal science/math requests into unnecessary clarification.

Thresholds above are design proposals, not results from a validated assessment instrument.

## Proposed implementation sequence

### 1. Evidence and topic contract

Add a small reviewed knowledge pack for the six topics. Each entry should contain supported claims, philosophical attribution, key ambiguities, unacceptable simplifications, sources with dates and limitations, and permitted fictional examples. Distinguish an empirical claim from an interpretation and an illustrative scenario. Sources should support the exact claim rather than merely share a keyword.

Likely integration points: `lib/lessons/references/`, `lib/lessons/references/search.ts`, and the shared authoring code. Keep general factual lessons on their existing behavior. Decide whether the topic is an explanation, reflection, or mixed request; the creator should not have to understand this internal classification. No hardcoded “one right life philosophy.”

Exit evidence: reviewed source/claim mappings; ambiguity and source-mismatch tests; agreement on severe-failure criteria.

Also make evaluation failure categories diagnosable before claiming an authoring improvement: retain non-secret stage, timeout/status category and finish reason, with prompts and credentials excluded. A generic writing error must remain an unknown-cause failure unless instrumentation establishes more. This is especially relevant to the baseline's incomplete hosted answers.

### 2. Authoring and conceptual review

Adapt `lib/lessons/author.ts` for a human situation → useful distinction → qualified explanation → optional application/reflection structure. The current mechanism/prediction instructions should not force every feeling into a single causal diagram or every values question into a binary quiz. Use a separate conceptual review checklist before a final draft is accepted. Check fallback and scene-rewrite paths as well as the main structured response.

This is a testable hypothesis about prompt design, not a causal conclusion from the baseline. Compare a research-only candidate against the unchanged writer with the same model, cases and review conditions before selecting the product change. Keep any observed improvement separate from the effect of changing model, duration or example.

Allow correction of a misconception without reproducing it as a persuasive headline. Ask a brief clarifying question only when ambiguity materially changes the answer. Keep quotes and current statistics out unless the knowledge pack supports them. Set explicit bounds on repair attempts and provider failure behavior.

Exit evidence: paired baseline/candidate review on the 24 cases; no severe regressions; provider and unavailable-writer errors kept distinct from semantic errors. Then run the 12 reserved cases once.

### 3. Storyboards and accessible media

Use comparisons of interpretations, boundaries, decisions and possible outcomes. Avoid a brain diagram that implies a verified biochemical mechanism, a single love chemical, an arrow that implies inevitability, or a balance scale that presents a person's worth as money. Label fictional examples and uncertainty where relevant. Preserve those qualifications in short visual labels.

Evaluate existing `core`, `compare` and `flow` drawings before adding another renderer type. If they cannot express a concept clearly, specify one new diagram with examples and a non-label-only teaching purpose. Related files include `lib/lessons/art.ts`, `lib/lessons/editor.ts`, `lib/lessons/media-speech.ts` and caption/timing code. Any new visual must work in narration, mute playback and a small-screen frame.

Offer optional pacing, caption size, transcript and audio preferences to all viewers. Do not automatically slow content or simplify its ideas because a character or audience is older. Measure the generated audio/captions; word counts are not a media test. Separate caption readability from caption style.

Exit evidence: full decoded videos, synchronized and complete captions, intelligible audio, accessible controls, and reviewed agreement between spoken and drawn claims.

### 4. Formative audience pilot

Recruit approximately 12–18 consenting adults across ages, backgrounds, technology confidence and access preferences. This is a proposed formative sample, not a statistically powered efficacy study. Include older adults without making every participant discuss personal loss or finances. Use fictional situations, permit skipping topics, and collect only necessary research data.

Give each participant four short clips with balanced presentation order. Ask them to explain the central distinction and apply it to a new situation. Separately measure respect, relevance, misinterpretations, caption readability, audio comprehension, replay points and control use. Optional delayed recall requires separate consent. Viewing time and completion are engagement measures, not proof of understanding or well-being.

Exit evidence: documented misunderstandings and accessibility problems resolved; success criteria set before collecting pilot results; no claim of demographic parity from a small sample.

### 5. Limited launch and monitored expansion

Launch a small reviewed collection before opening broad unsupported advice categories. Use examples such as “Caring without controlling,” “Plans change; choices remain,” “Money creates options,” and “Possible reward is not a promise.” Keep feedback options for inaccurate, unclear, emotionally inappropriate and visually misleading results. Track actual failure categories rather than only thumbs-up rates.

Preserve credit, paid-export, ownership, privacy, Auth and job-lifecycle behavior. This proposal requires no payment gateway change and no shared Auth change. Run the appropriate integration and release checks only after approved product implementation; no deployment is part of this research task.

## Approved first implementation

The recommended first implementation slice is **the topic contract plus authoring/review improvements**, followed by the same frozen evals. Presentation controls and audience rollout follow the observed content results and rendered-media review. This keeps the first change reviewable and allows the plan to change if the baseline exposes a different primary failure.
