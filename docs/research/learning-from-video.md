# What can a viewer learn in 30 seconds?

For VidLash’s [shadow demonstration](../../scripts/shorts-cases.ts), a viewer should be able to explain what happens when the toy moves in **either** direction. Repeating the answer shown in the clip tests recall. Solving a changed problem tests transfer. Use transfer to decide whether the animation earns its screen time.

## What the experiments support

**Motion.** [Berney and Bétrancourt](https://www.sciencedirect.com/science/article/pii/S0360131516301336) pooled 61 experimental studies involving 7,036 learners. Animation had a small average advantage over static graphics on learning measures, about 0.23 standard deviations (95% confidence interval 0.12–0.33). The comparison concerns how instructional material was represented. It gives no estimate for adding a camera zoom, speeding up cuts or making a drawing pulse.

**Signaling.** A signal directs attention to a relevant feature. Across 103 studies, [Schneider and colleagues](https://www.sciencedirect.com/science/article/pii/S1747938X17300581) estimated an average gain of 0.33 standard deviations on transfer tests (95% confidence interval 0.22–0.43). Results vary. In [an experiment with a cardiovascular animation](https://www.sciencedirect.com/science/article/pii/S0747563210001470), adding cues failed to improve comprehension or transfer at either playback speed. Give each cue a specific relationship to explain.

**Timing.** In [Mayer and colleagues’ experiments on lightning and brakes](https://openurl.ebsco.com/contentitem/pdh%3A1999-15231-006?crl=f&id=ebsco%3Apdh%3A1999-15231-006&sid=ebsco%3Aplink%3Ascholar), students did better overall on recall, matching and transfer when narration accompanied the animation or alternated with it in short corresponding segments. Presenting the entire narration and entire animation separately produced poorer results. The two closely timed formats did not differ significantly. This supports keeping each explanation close to its visual event. It leaves the precise timing open.

**Placement.** [Johnson and Mayer](https://pubmed.ncbi.nlm.nih.gov/22309059/) tracked eye movements while participants studied a single slide about brakes. Integrating explanations with the diagram increased shifts between words and graphics in all three experiments. Transfer improved significantly in the two comparisons against a separate paragraph. The comparison against a legend was inconclusive. Try short labels beside the parts and preserve readable speech captions.

## Prediction and retrieval serve different purposes

A prediction asks viewers to commit before they see the outcome. In [Crouch and colleagues’ physics course](https://mazur.harvard.edu/sites/g/files/omnuum6426/files/mazur/files/rep_160.pdf), classes rotated through demonstration formats. Recording predictions added about two minutes. At semester’s end, fully correct explanations occurred on 30% of prediction trials, 24% of observation trials and 22% of trials without a demonstration. The reported significance tests used the last group as the reference. The study leaves the benefit of a one-second silent pause unresolved.

[Carpenter and Toftness](https://www.sciencedirect.com/science/article/pii/S2211368116301103) found that answering questions before video segments helped students remember both targeted and other details. Across materials, a [preregistered meta-analysis](https://pubmed.ncbi.nlm.nih.gov/37640836/) found gains concentrated on questioned information (0.54 standard deviations) with little average benefit elsewhere (0.04). Aim the question at the central idea.

Retrieval asks learners to recall something already taught. [Szpunar and colleagues](https://pmc.ncbi.nlm.nih.gov/articles/PMC3631699/) tested 80 students across two experiments with a 21-minute statistics lecture. Quizzes between segments improved cumulative scores on repeated questions. Whether a viewer in a scrolling feed attempts an unanswered prompt remains unknown.

## A proposed cut and test

1. Show a point light, opaque toy and wall. Ask “If I slide the toy toward the light, will its shadow grow or shrink?” Keep the title neutral and both choices equally prominent through the [question pause](../../lib/lessons/media-speech.ts).
2. Keep the camera, wall and lamp fixed. Slide the toy as the narrator describes the move. Trace two rays past its edges to show [why the shadow grows](https://beam.berkeley.edu/lessons_archive/BEAM_away_the_shadows.pdf#page=5). Mark the old shadow limits for comparison.
3. Compare the [renderer’s interval schedule](../../lib/lessons/media-frames.ts) with reveals timed to the matching speech cues. Use identical drawings, audio and duration. Inspect the rendered frames with sound and muted for premature answers or covered labels.

Randomly assign new learners to one cut each. In a separate trial, compare the prediction prompt with an equally long observation instruction. Keep the silent interval identical. Ask both groups what happens when the toy moves toward the wall and why. Predefine full credit as predicting shrinkage and explaining how the rays meet the wall closer together. Have reviewers blind to condition score responses independently. Report raw counts, the difference in success rates with a confidence interval, and missing responses by group. Track completion separately. Use the [five-person pilot](../pilot.md) to catch confusing wording before sizing a comparison for a meaningful learning gain.
