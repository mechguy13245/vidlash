# Lesson fact check

**19 December 2026 · 18 synthetic drafts · 6 follow-up drafts**

**Five of the first six rewrites resolved the identified issue.** Case-016 still needed a physics clarification. The follow-up below separates those first reviews from later developer checks.

## Follow-up on the corrected drafts

- Case-016 now explicitly distinguishes a perpendicular ray going straight through from slanted rays bending away from vertical. The 60-second recording retained that distinction.
- Case-078 still omitted a condition on a second generative attempt. A [reviewed geometry lesson](../../lib/lessons/references/parallelogram.ts) now shows the cut and the steep-slant exception. The same original question selected this lesson via the existing matching step. The movement spans six units in both the script and the drawing.
- Case-180 changed the example to steady horizontal motion across a flipbook. The final question changes the number of pages while holding the turning rate fixed. This avoids making a bounce claim without drawing an upward path.
- Case-122 no longer links to railway history in the retest. The clock appears at the spoken 2:45 reveal, with the minute hand at 9 and hour hand three quarters of the way from 2 to 3.
- These targeted fixes have not been validated by learners. A fresh generation can still differ. See the [sprint report](quality-sprint.md) for scope and remaining risks.

Answer the opening question using only the information given so far. In case-047 and case-105 both choices were defensible. In case-092 the example changed the operation halfway through. For procedural lessons, try the last instruction literally. That exposed invalid Python and a geometry construction with a missing condition.

## What was checked

I chose examples across subjects from the first 180 case numbers, including straightforward examples and suspected mistakes. These counts describe this sample only. I read the prompt, scene headings, narration and `visual` text in `.vidlash/sprint/baseline/<case-ID>.json`. The six comparisons use the same filenames under `.vidlash/sprint/revision/`. Quoted claims are from the baseline unless marked otherwise. I recalculated the examples and tried the Python edit locally.

These are script and visual-text checks. No rendered footage, sound, timing or learner responses were assessed. The **Try** questions are new, untested prompts for a viewer after the lesson. Keep the answers hidden until the viewer has explained their prediction.

## Six revisions checked against the original error

### case-016 · Why a pool looks shallow

**Baseline.** The opening correctly reverses the question’s mistaken premise. But “each ray bends away from the straight-up line” includes the vertical ray. A ray perpendicular to the surface passes straight through. Nearby angled rays bend away from vertical and appear to come from a shallower point. Near straight down, 2 m appears about 1.5 m. [UC Davis on ray direction](https://physics7.physics.ucdavis.edu/Physics7/7C_common/7C.pdf#page=79) and [University of Maryland on apparent depth](https://www.physics.umd.edu/courses/Phys375/Anlage_Fall2010/HW%202%20Sol%20Phys%20375%20F10.pdf#page=2)

**Revision · edit.** The 3 m example correctly gives about 2.25 m. “So the ray bends away from the vertical as it leaves” still omits the angle, then one ray becomes several traced lines. Say “Two rays leave the tile at slight angles. Both bend away from vertical as they enter air.” Change `Ray bends at surface` to `Slanted rays bend` and extend both rays backward to the apparent tile.

**Try** — A coin looks 60 cm deep when viewed almost straight down through still water. Roughly how deep is it? **Answer** — About 80 cm, since 60 × 1.33 ≈ 80.

### case-047 · Fog on cold glasses

**Baseline.** “Is it the cold glass or the room air?” sets up a false choice. The lens temperature and the moisture in the air both matter. A lens below the air’s dew point can collect tiny water droplets. [Cornell Cooperative Extension on condensation on glass](https://albany.cce.cornell.edu/resources/moisture-condensation-of-windows-fact-sheet#page=1)

**Revision · resolved.** The choice is gone. `Below dew point → Vapour condenses → Droplets scatter light` answers the winter question. In the pocket comparison, say a warmer lens *can* fog less. If both lenses stay above the dew point, neither fogs from room air.

**Try** — A room’s dew point is 10 °C. Which dry mirror can fog when brought in, one at 6 °C or one at 14 °C? **Answer** — The 6 °C mirror cools adjacent air enough for condensation.

### case-092 · One extreme score and two averages

**Baseline.** “One huge score joins a small list” conflicts with `8 becomes 80`. For 4, 5, 6, 7, 8, **adding** 80 gives mean 110 ÷ 6 = 18⅓ and median 6.5. **Replacing** 8 with 80 gives mean 20.4 and median 6. The draft calculates the second operation correctly. [NIST definitions for odd and even lists](https://www.itl.nist.gov/div898/handbook/eda/section3/eda351.htm)

**Revision · resolved.** The hook now specifies replacement. The calculation labels list all five scores. Replacing 8 with 98 gives mean 24, then replacing 98 with 998 gives 204. The middle value stays 6 because the largest score keeps its rank. A different replacement could move the median.

**Try** — Add 100 as a fifth score to 2, 4, 6, 8. What happens? **Answer** — The mean rises from 5 to 24 and the median from 5 to 6. There is now one middle score.

### case-105 · Updating a running average

**Baseline.** “Your average is six, and a ten arrives” leaves both `Reaches eight` and `Stays below eight` possible. With one previous 6, the new mean is 8. With 4, 6, 8 it is 7. The change equals the gap between the new value and old mean divided by the **new** count. [Carnegie Mellon’s incremental mean derivation](https://www.andrew.cmu.edu/course/10-703/slides/Lecture5_MC_9-12-2018.pdf#page=11)

**Revision · resolved.** `Four average 10` comes before the prediction. Adding 20 gives 60 ÷ 5 = 12. If nine values averaged 10, the same arrival gives 110 ÷ 10 = 11. Keep the count beside the average.

**Try** — Four trips average 9 minutes. The fifth takes 4 minutes. What is the new mean? **Answer** — 8 minutes. The fifth trip is 5 below the old mean, so the mean falls by 5 ÷ 5.

### case-106 · Printing fruit in order

**Baseline.** The loop correctly prints pear, mango, lime. “In Python, move the print line after the loop. Only lime prints” fails if printing was the only instruction. Removing it leaves an empty body and produces an indentation error. Leaving an indented `pass` and printing afterward gave `lime` locally. [Python’s loop rules](https://docs.python.org/3/reference/compound_stmts.html#the-for-statement) and [placeholder statement](https://docs.python.org/3/reference/simple_stmts.html#the-pass-statement)

**Revision · resolved.** Appending kiwi before the loop runs yields four lines ending in kiwi. The new labels start at `position 0`. Say “In a Python list” to give that numbering convention a context. [Python list examples](https://docs.python.org/3/tutorial/introduction.html#lists)

**Try** — With one print per fruit, what comes out for lime, pear, lime? **Answer** — Three lines in that order. Repeated items still get a turn.

### case-165 · Dating a burial in a pit

**Baseline.** The prompt asks for the order of events. The pit example switches to the age of the object with “the bead is younger than every cut layer” and `Bead is youngest`. A later pit can contain a much older bead. The cut and subsequent fill are later than the layers they disturb. [Binghamton University on pits and layers](https://www.binghamton.edu/programs/cap/educators/stratigraphy.html) and [University of Bristol on older material in newer deposits](https://research-information.bris.ac.uk/files/189624767/Final_Copy_2019_01_23_Casanova_E_PhD.pdf#page=44)

**Revision · resolved.** `Coin buried later` now dates the right event. Keep “undisturbed” in the first comparison, where the lower layer formed first.

**Try** — A trench cuts through an old floor. Its fill contains a ring. What can you date relative to the floor? **Answer** — The trench and the ring’s burial in it came later. The ring could have been made before the floor.

## Two more instructions to fix before recording

### case-078 · Cutting a parallelogram into a rectangle

“Cut from a top corner, square to the base” leaves the learner to choose the corner. The drop from the wrong one can miss the base. With a large enough sideways shift, **both** miss. The area still equals base × perpendicular height. [Open University’s rearrangement](https://www.open.edu/openlearn/science-maths-technology/mathematics-statistics/geometry/content-section-3.1) and [Illustrative Mathematics on heights outside the shape](https://cms-assets.illustrativemathematics.org/yjno4sr5lehl009lrize185fiifp#page=10)

Replace `Top corner` with `Corner over the base`. Specify a 6-unit base with the top edge shifted right 2 units. Drop a perpendicular from the upper left corner and move the left triangle to the right. Mark the matching edges. Keep this example within the range where the cut reaches the base.

**Try** — A 4-unit base runs from 0 to 4. The top edge runs from 5 to 9, three units higher. Can either top corner drop straight onto the base, and what is the area? **Answer** — Neither lands on the segment. The area is still 4 × 3 = 12 square units.

### case-180 · Making a flipbook bounce

The explanation of apparent motion fits the question. But “each page shows the same ball, drawn slightly lower than before” produces only a fall. The visual stops at `Touches ground`. Add drawings that move progressively upward after contact. Ask whether the ball changes position **on one page**, since the pages themselves do move. Small changes and rapid flipping help smooth the motion. [University of New Hampshire flipbook activity](https://www.unh.edu/leitzel-center/sites/default/files/media/2021-10/fairy-tale-flip-book_-activity-plan.pdf#page=3)

**Try** — Draw a dot a little farther right on each page. Flip the same pages in reverse order. Which way does it seem to go? **Answer** — Left. Reversing the order reverses the sequence of positions.

## Six explanations to qualify

### case-002 · Pushing a door

“Torque is your push times its distance from the hinge” explains the handle advantage for a perpendicular push. Direction matters too. For the same turning effect at half the distance, twice the force works if the angle stays the same. Replace `Your push` with `Push square to door` and keep the two force arrows parallel. [UC Santa Barbara door demonstration](https://web.physics.ucsb.edu/~lecturedemonstrations/Composer/Pages/28.18.html)

**Try** — Push the handle directly toward the hinge along the plane of the door. How much turning effect does that give? **Answer** — Zero about the hinge axis, because the line of force passes through it.

### case-030 · A telescope’s light collection

“It has a hundred times the area, so a hundred times the light” answers the collection question for an ideal circular opening ten times as wide. The `Area: 100` and `Area: 400` labels are correct relative to the eye’s pupil. “The beam is narrow enough for your pupil” depends on the eyepiece. Some light misses the eye if the outgoing beam is too wide. Label the ratio `Light collected` and describe an eyepiece that fits the beam to the eye. [Ohio State on collecting area](https://www.astronomy.ohio-state.edu/weinberg.21/A161/lecture12.html) and [University of Portland on the exit pupil](https://faculty.up.edu/lulay/EGR491/Optics4-TelescopeSpecifications.pdf#page=11)

**Try** — Two ideal telescopes have clear openings of 5 cm and 15 cm. In the same time, how much starlight does the larger collect? **Answer** — Nine times as much, because the diameter triples and area scales with its square.

### case-045 · Moving sand dunes

“Sand leaves the back and builds the front” describes a mobile dune in a steady prevailing wind. Show the wind arrow and label the gentle side `Windward` and the steep side `Downwind`. The ending `Grains held, stays put` overstates what plants guarantee. Roots help stabilize sand, but even vegetated dunes can erode. [National Park Service on moving dunes](https://www.nps.gov/im/chdn/dune-dynamics.htm) and [wind erosion in vegetation](https://www.nps.gov/slbe/learn/nature/sand-dune-geology.htm)

**Try** — A bare dune gets a lasting wind from west to east. Which side gains sand as the dune migrates? **Answer** — The east side, sheltered downwind of the crest.

### case-108 · Ending a while loop

“Add a line that increases count by one on each pass” fixes the example. It already has a stopping test, so the heading `Adding a stopping condition` misidentifies the change. Use `Move count toward the limit`. The trace correctly ends at 4 after printing 1, 2, 3. In Python, a `break` can also end a loop even while its test stays true. [Python’s while statement](https://docs.python.org/3/reference/compound_stmts.html#the-while-statement)

**Try** — Start at 5. While the count is positive, print it and subtract 2. What prints, and why does the loop stop? **Answer** — 5, 3, 1. The next count is −1, so the test fails even though the count never equals zero.

### case-150 · Hearing rhyme

“Two lines rhyme when their final words match from the last stressed vowel onward” gives the rule for a **perfect end rhyme**. The lesson later introduces slant rhyme. Rename the `Rhyme` card `Perfect end rhyme` so that exception makes sense. The contrast between *though* and *cough* usefully separates spelling from sound. [Academy of American Poets glossary](https://poets.org/glossary/rhyme)

**Try** — Do lines ending in *blue* and *through* make a perfect rhyme in standard English? **Answer** — Yes. Their endings sound alike despite the different spelling.

### case-153 · Papyrus as a writing surface

“Pressing and drying bond the layers” is a reasonable reconstruction. The crosswise pith layers and joined rolls are well documented, while the exact ancient method remains uncertain. The opening visual is empty and the narration starts with manufacture. Lead with `Write on sheets → Join sheets → Carry a roll` to answer why it was useful. Replace “it rots” with “damp storage can damage it.” [The Met on papyrus construction](https://www.metmuseum.org/essays/papyrus-making-in-egypt) and [University of Michigan on preservation](https://apps.lib.umich.edu/files/collections/papyrus/exhibits/writing/intro.html)

**Try** — An inventory outgrows one sheet. How could a scribe keep the record together and portable? **Answer** — Paste overlapping sheet edges together and roll up the longer record.

## Four sound core answers

### case-032 · Seeing the Moon before sunset

“So it rises around midday and is already high at sunset” fits the first quarter Moon at many locations. Its orbit explains why it can be above the horizon in daylight, and reflected sunlight makes it visible. The comparison `Rises around midday` versus `Rises around sunset` for the full Moon rightly uses approximate times. Allow for latitude, season and sky conditions. Say it *can* stand out against blue sky. [NASA’s phase and visibility guide](https://science.nasa.gov/moon/moon-phases/)

**Try** — Could you see a third quarter Moon on a clear morning after sunrise? **Answer** — Yes. It typically rises near midnight and sets around midday.

### case-107 · Looping over an empty list

“A for loop runs its body once per list item” explains why this print instruction never runs. The `Zero items → Body runs zero times` labels agree. Keep the statement about silence specific to the loop body, since later instructions still run. [Python’s for statement](https://docs.python.org/3/reference/compound_stmts.html#the-for-statement)

**Try** — A program prints “Start”, loops over an empty guest list printing each name, then prints “Ready” outside the loop. What appears? **Answer** — “Start” then “Ready”, with no names between them.

### case-122 · Reading a clock

“The hour hand sits just before three” resolves what *near three* means. The labels correctly pair minute hand at 9 with 45 minutes past and the short hand still before 3 with 2:45. Show both hands together. The later `3:15` comparison also requires the hour hand to move.

**Replace the citations.** The draft links to [railway history](https://www.networkrail.co.uk/stories/180-years-of-railway-time/), a [museum dial](https://collection.sciencemuseumgroup.org.uk/objects/co1016/clock-dial-marked-potter-railway-time-1840-1880) and the [Statutes (Definition of Time) Act 1880](https://www.legislation.gov.uk/ukpga/Vict/43-44/9/pdfs/ukpga_18800009_en.pdf#page=1). For the actual five-minute counting rule and quarter hours, use the [TasTAFE numeracy tutor manual, printed pages 132–133](https://libraries.tas.gov.au/wp-content/uploads/2025/09/250146-TasTAFE-Adult-Literacy-and-Numeracy-Tutor-Manual_Part-Three_wcag.pdf#page=139).

**Try** — The minute hand points at 8 and the short hand lies between 5 and 6. What time is it? **Answer** — 5:40, or twenty to six. Eight groups of five minutes have passed since five.

### case-137 · Its and it’s

“Its shows the paw belongs to the cat” directly answers the question. The onscreen `it's = it is` works for the sleeping example. Add `or it has` to match the narration and cover the second common expansion. [Yale Poorvu Center on possessives and contractions](https://poorvucenter.yale.edu/sites/default/files/2025-05/Possessives_Schriever.pdf#page=3)

**Try** — Fill both blanks in “___ lost ___ collar.” **Answer** — “It’s lost its collar.” The first expands to *it has*. The second identifies whose collar.
