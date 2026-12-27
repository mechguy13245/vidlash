# VidLash pending work

## Video templates

- [x] Add playable Classic and Story mode templates, editorial trend ranking and a locally narrated Stoicism story. [Catalog and workflow guide](video-templates.md)
- [ ] Review the Story mode preview and additional custom prompts before merging. Evaluate a straw demonstration separately. Keep generated video shots off until approved.

## Editorial motion for short lessons

**Status as of December 27, 2026.** The revised Stoicism cut is ready for another local design pass. The reviewer prefers it to the first word-timed cut and wants to combine additional improvements before merging. Production deployment comes after that review. [Prototype notes and local previews](research/editorial-motion-prototype.md)

- [ ] Compare the next cut against the standard and revised Stoicism previews. Preserve the source narration and captions in the comparison so feedback stays focused on the visuals.
- [ ] Try the next skills or visual techniques in local drafts. Record the techniques that improve the lesson and bring those into the combined cut. Keep the existing renderer and saved audio for the comparison.
- [ ] Review the motion beat by beat. Give an opening, a comparison, a worked example, and a conclusion different jobs. Move words or diagrams to direct attention, then hold the result long enough to read. Keep the final takeaway readable through the end.
- [ ] Try the combined approach on another saved lesson with a different teaching structure. Check a phone-sized preview with sound on and muted. Look for clipped type, overlapping labels, caption collisions, accidental quiz spoilers, and movement that makes the explanation harder to follow. Use existing recordings and local renders to avoid paid API calls.
- [ ] Combine the approved visual changes and run the motion, caption, type, and worker-bundle checks on the combined branch. Fully decode the comparison exports and confirm the reused narration and caption timings match.
- [ ] Merge after the combined review. Before deploying, prepare a Sandbox snapshot from the merged renderer bundle and verify cached-audio playback and caption revision there. Configure the matching snapshot for the application release and verify the live deployment. [Renderer release procedure](runtime-deployment.md#prepare-the-rendering-snapshot)

The prototype remains on the local `feature/editorial-lesson-motion` branch.
