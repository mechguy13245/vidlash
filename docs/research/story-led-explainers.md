# Story-led explainers for VidLash

Local research and proposed experiment, December 27, 2026. No rollout decision.

## Seven reference edits

I sampled frames through each clip, inspected endings and selected openings more closely, and transcribed each complete audio track locally. Times are approximate. These are observations about the cuts. They don't establish audience retention, the production software, or the accuracy of the claims. Verify subject matter independently. Reuse storytelling principles only.

| Reference in supplied order | What happens | What to borrow |
| --- | --- | --- |
| [Three rocks](https://x.com/Samanth09611221/status/2136836751456907386) · 66s | At 0–6s rocks drop and water escapes. At 17–23s the taller barrier overflows. At 33–48s the view switches to the cracking base. By 59–65s the village lights up. | The force that caused the problem becomes useful. Change viewpoint when the cause is hidden. Show the benefit before naming the invention. |
| [Turbine blade](https://x.com/sacista_/status/2137117527394357417) · 115s | Cast a blade, put it to work, watch it stretch at 23s. Return to the mold and move inside the metal. At 66s the first fix gets a name. At 76–105s a spiral narrows the field to one grain. | Start with a familiar action. Earn a technical term by showing why the viewer needs it. Mark exaggerated motion as the clip does. |
| [Snow hotel](https://x.com/AylaTechAI/status/2136140923008700441) · 78s | A guest is buried by 5s. His rating tracks each fix. Breakfast comes back as a running joke at 45s. A star seen through a vent leads to five stars, then snow resets the score at 73–77s. | Give a character a measurable goal. One recurring prop can teach, get a laugh and set up the ending. Keep comic exaggeration distinct from fact. |
| [Ironclad beetle](https://x.com/Austin211158161/status/2134962184593555761) · 60s | The road sets up a car threat. Armor helps against a bird but costs flight around 10s. The car comes back at 40s and passes over the beetle at the end. | Postpone one specific test. Make upgrades carry tradeoffs. Frame evolution accurately without implying animals consciously choose traits. |
| [Hornbill](https://x.com/Neriah_Zamora/status/2136769460853936222) · 67s | The bird seals herself inside. From 15s onward a slit explains protection, feeding and waste. At 49–58s the mother leaves and the chick repeats the behavior. The last image is the open hole. | One location can hold a whole story. Alternate inside and outside. Let a second character complete the pattern. |
| [Offshore foundation](https://x.com/KenyaFraternity/status/2137082405140009391) · 97s | The camera follows a bucket from crane to seabed and cuts inside by 5s. At 48–65s excessive suction introduces two risks. At 81–89s the process reverses. A logo follows. | Use scale cues and cross-sections for invisible forces. Reversal can test understanding. Skip the long branded tail. |
| [Sword](https://x.com/Samanth09611221/status/2136478114490593357) · 78s | The opponent breaks the first attempt by 6s. Repeated tests expose different limitations. At 65–70s a water bottle makes weight tangible. The opponent becomes a customer at the close. | Keep the tester and setting consistent. Use a familiar comparison and resolve the relationship. |

## What changes in an episode

The consistent pattern is a concrete situation, a prediction and a visible consequence. Several cuts chain fixes. The hornbill uses a life cycle, and the turbine blade follows an investigation. Avoid turning every script into the same string of reversals. Six clips last roughly 60–97 seconds and one nearly two minutes. For 30 seconds use one question and one turn. For 60 seconds allow a second complication if it changes the answer.

Our [earlier cut](editorial-motion-prototype.md) introduces Maya at 19.03s. The opening asks the viewer to hold several abstractions in memory. Keep that cut as a control. Rewriting the narration changes the experiment, so use a local scratch read for the new cut and keep its audio fixed across subsequent visual variants.

### First storyboard · Stoicism, 30 seconds

| Time | Scratch narration | Action |
| --- | --- | --- |
| 0–4 | “This is sloppy.” Maya's thumb is already on Send. | Open on the criticism and an angry draft. Hold just before contact. |
| 4–9 | Her face is hot. Has she already failed at Stoicism? | Pull back to her reaction. Keep the phone in frame. |
| 9–15 | That first sting came on its own. Then came a thought. “He thinks I'm useless.” | Return to the message. A separate thought appears beside it. Distinguish the thought from what was written. |
| 15–21 | She reads it again. Did he actually say that? | The thought disappears. Hold the original three words in the same place. |
| 21–26 | She's still hurt. She deletes her reply and asks, “Which part needs work?” | Replace the draft. Same thumb, same button. This time she sends. |
| 26–30 | That's one Stoic practice. Question the judgment before you act. | The new reply stays visible. End on the consequence without another title card. |

### Second storyboard · Why does a straw work, 30 seconds

Open with a finger trapping water in a straw lifted out of a glass. Invite a prediction about lifting the finger. Show the drop. Replay from the side with the water level and trapped air visible. Explain how the air pressure above falls as water starts to move down, while outside air pushes up from below. Open the top, equalize pressure and let gravity drain the water. End by repeating the first shot with the viewer able to predict the result. Use a wide enough straw to avoid capillarity dominating. Validate the demonstration before animating. At 60 seconds add the related question of why a hole above the waterline makes drinking harder.

## Implementation order and acceptance

1. **Prove the edit locally.** Make low-resolution timed sketches for both stories. No provider calls. Review once muted and once with a scratch read. The first frame must contain the subject and action. By five seconds a viewer should know what is at stake. Freeze just before the reveal and ask for a prediction.
2. **Change the writing contract.** In lib/lessons/author.ts and human-author.ts keep existing accuracy, safety and misconception rules. Let sentence length vary across the existing scene budget. In the same writer response request an optional story plan tied to the narration. Choose a structure appropriate to the topic, a protagonist or object, an opening question, a final observable answer and the beats connecting them. Direct answers remain appropriate for misleading premises. Keep the prompt box unchanged.
3. **Make continuity explicit.** Extend lib/lessons/types.ts with an optional versioned plan. Each beat points to a scene, subject ID, initial state, action, result, viewpoint and a spoken phrase for timing. A scene can contain multiple beats. Use an allowlist of actions and assets. Validate references, consistent state, phrase matches and final resolution before rendering. Older lessons and invalid plans use the current path without a paid retry.
4. **Build two reusable visual systems first.** In lib/lessons/media-frames.ts dispatch supported plans before generic artwork. Use a persistent environment with editable props for social situations and a side-view cutaway with controlled layers for physical mechanisms. Reuse motion-editorial.ts timing, word alignment and caption layout. Frame action across the portrait canvas, reserve readable space for captions, and avoid covering the evidence with labels. Move the camera only to reveal information. Add a pause before a decision and hold after it. Stage the sound of an action on contact using cleared local effects if available.
5. **Test optional generation separately.** If the sketches work but acting or organic motion is weak, compare one silent 5s shot with a controlled start and end against the local version. [Kling O3 on fal](https://fal.ai/models/fal-ai/kling-video/o3/standard/image-to-video) documents both frame inputs. [Meta Muse Video](https://ai.meta.com/blog/introducing-muse-image-muse-video-msl) is another candidate pending API access, price and usage checks. Keep labels, physical relationships, numbers, and captions deterministic. Validate output against both frames. Cache by model, inputs and settings. Persist request IDs before polling, cap spending before submission, and fall back locally on failure. Caption edits reuse the original media. No generation until approved.
6. **Evaluate separately.** Randomize which version each first-time viewer sees. Start with five viewers per cut for qualitative feedback. Ask what they expected at five seconds, why the result happened, and how they would apply it to a new case. Aim for four of five correct explanations and no recurring misconception. Record skips, confusion and voluntary replay. Treat this as a pilot. For published tests compare matched topic, duration and distribution using early retention, completion, saves and transfer accuracy. No claim of virality from these examples.
7. **Release later.** Run timing, caption, compatibility, replay, cost and worker-bundle tests. Review both local cuts before merging. A renderer release needs a matching Sandbox snapshot and hosted playback checks. Keep this work off production until approved.
