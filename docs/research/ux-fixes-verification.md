# UX fixes and release verification

19 December 2026 · `research/educational-shorts` · Local creator and Advanced Studio

This closes the implementation pass following the [28-issue user walkthrough](creator-walkthrough.md): 26 findings are fixed, and two broader content-quality findings remain partial. The audited incorrect pizza, Moon and Spanish boat examples now have corrected explanations and matching drawings. Drawing-only revisions preserve supplied narration. Both editors disclose credit costs and preserve earlier versions. The two broader limits are custom artwork coverage and verification of arbitrary generated claims; those are not solved by fixing the observed examples.

## Findings and disposition

| Original issue | Result |
| --- | --- |
| 1. Pizza changed the calculation | Exact subtraction keeps the supplied quantities. Both the visible final slices and narration end on five for eight minus three. Regression tests cover 176 subtraction examples. |
| 2–3. Daytime Moon explanation and correction | Prepared narration includes the horizon, reflected sunlight and visibility against the sky, with reading links. Genuine correction requests still select the corrected explanation. |
| 4. Spanish boat physics | The ship at rest has balanced forces. Spanish system narration is selected. The longer narration was shortened to fit the target without speeding speech. |
| 5. Drawings did not teach the point | Pizza, Moon, boat and condensation examples now show their actual objects and changes. **Partial:** arbitrary custom topics can still use simple symbols or diagrams. |
| 6. Picture edits rewrote speech | Glass and Moon drawing requests preserve supplied words. Unsupported drawings are rejected before a charge. Explicit “keep the original script” takes precedence over a prepared correction. |
| 7. Mid-flow credit shortfall | The full start/export cost is disclosed before spending: 30 credits per idea or version, 20 per MP4, 1 per text file. Studio preview assets and rendering are included. |
| 8. Old Studio cut looked current | Changed settings mark the player as a previous render and hide its download action until a current render is ready. |
| 9. Unverifiable custom facts | Prepared examples include reading links; generated material clearly identifies missing sources and links to its reviewable script. **Partial:** a warning and transcript cannot independently verify an unfamiliar claim. |
| 10. Inaccurate feedback dead end | Scene and reason carry into a correction draft. |
| 11. No correction while rendering | A scene can be edited into a saved draft during rendering, then submitted once the original completes. |
| 12. Examples destroyed drafts | Choosing a question retains an Undo path and preserves the prior draft. |
| 13. Queue uncertainty | Position and “Next in line” are shown. |
| 14. Phone lost the player | Reading position is preserved; Play from start brings the player into view. |
| 15. Competing or truncated text | Supplied-script headings are meaningful; captions carry the full narration rather than repeating a truncated sentence under a symbol. |
| 16. Indistinguishable copies | Versions are grouped and identified by duration, caption style, version and saved draft state. |
| 17. Duplicate filenames | MP4, transcript and captions consistently include caption style, duration and video ID. |
| 18. Late retention warning | Result/download controls show the expiry date and link to My videos. |
| 19. Artwork could not be inspected | Studio shows fitted thumbnails and an enlarged artwork dialog. |
| 20. Conflicting scene limits | The shared 2–8 scene range is used throughout Studio. |
| 21. Style lacked caption controls | The Style panel contains the shared caption picker. |
| 22. View video appeared inert | The prominent action starts playback when the finished player is in view. |
| 23. AI was rejected | Two-character topics are accepted; AI has a prepared lesson. |
| 24. Language promise mismatched output | English/Spanish narration behavior is disclosed; Spanish requests no longer show “Voice tuned for English.” |
| 25. Caption choice hidden | The collapsed summary includes the selected style. |
| 26. Transcript action ambiguous | File actions say Download transcript / Download captions. |
| 27. Deleted link misleading | The unavailable message includes deletion, expiry and browser ownership as possibilities. |
| 28. Original deletion unclear | Confirmation names the selected video and explains that other versions remain. |

## Additional defects caught during final review

- A Moon request mentioning both the science and “keep the script” reached the prepared correction before drawing handling. Reordered intent handling and added two explicit preservation regressions.
- The evaluator looked for prepared IDs in the custom-question suite, so `--captions rotate` actually used Marker for all prepared lessons. It now rotates by the evaluated item index and reports coverage by style.
- A sign-out error used a sentence while the login UI accepted only message codes. A fixed code now shows the error and an account retry link, including thrown provider failures.
- Another open tab could retain private drafts after sign-out and re-save old Studio state. A shared session marker now clears active editors, rejects stale writes, clears restored tab drafts, and stops delayed request callbacks from restoring them. Saved account videos are retained.
- Local review tooling could inherit connected speech settings or reuse output after an untracked source change. Offline tools now disable live providers and trace export; benchmark/review fingerprints include the recursive lesson source tree and relevant dependencies. The standalone sample-render command now also forces offline/system speech; a real render and full decode passed with conflicting paid-voice settings and all fetch calls blocked.

## Verification evidence

The final speech evaluation is at `.vidlash/acceptance/2026-12-19-final/evaluation-final/report.json`. It is a speech/timing evaluation, not 48 rendered MP4s.

| Evaluation | Result |
| --- | ---: |
| Prepared lesson variants | 48/48 |
| Scenes with visual instructions | 254/254 |
| Pop / Marker / Classic variants | 16 / 16 / 16 |
| Caption cues / pages | 1,065 / 1,379 |
| Fast cues / pages | 0 / 0 |
| Failed validations | 0 |
| Scenes with a visual hold over three seconds | 19 |

The 19 holds occur in 12 lessons and track spoken reveal cues; the longest is about 7.9 seconds. They remain pacing observations for learner review. The earlier 66.3-second Spanish boat warning cleared after the long script was shortened.

The recovered completed acceptance run rendered six videos and downloaded six masters plus 12 text files. It checked full decode, H.264/AAC dimensions and timing, caption/transcript agreement, accurate debits, and free rejection of unsupported drawings. The glass visual revision changed pixels while keeping identical AAC audio, captions and scene boundaries. The earlier render matrix passed eleven exports: four examples at both lengths, one narration revision, one caption revision and one supplied script. All 4,313 decoded frames in the six-video acceptance pack passed caption-margin checks.

The fresh shared-browser walkthrough used a separate local test instance. It created the pizza lesson, read its script during rendering, played scene four and inspected five visible slices, confirmed the unpaid export screen, activated a simulated Creator month, and downloaded MP4, text and VTT. The balance changed from 30 to 0 at creation, to 250 after the simulated month, and to 228 after the three downloads. A Classic caption revision cost another 30 and displayed as V2. At 360 pixels the page had no horizontal overflow. No real payment occurred. Those historical balances use the earlier test offer; current monthly plan amounts are documented in [credits and plans](../credits-and-plans.md).

`npm run verify` passed lint, TypeScript, the complete offline regression suite, an optimized build, all 36 private-file trace checks, and the HTTP release checks. The release checks include ownership, retry/idempotency, refunds, deletion, paid export gating and concurrent credit spending. After merging production Auth commit `0764119`, all 14 Auth compatibility tests, the draft/sign-out regressions, lint, TypeScript and a new production build passed again.

The two downloaded browser MP4s also passed full FFmpeg decoding as 1080 × 1920 H.264. The caption-style revision retained identical AAC audio; the exported text and WebVTT matched the script and used distinct filenames.

A second shared-browser check populated real creator and Studio drafts, then sent the app's sign-out storage/BroadcastChannel notification from a disposable third tab. Both editors hid their private content and cleared storage. Full reloads restored empty editors. This verifies browser notification handling; real provider outcomes were covered separately by the sign-out route tests. A Spanish request displayed the Spanish narration/captions hint at 360 pixels without horizontal overflow.

The post-merge HTTP release checks also passed, including the real Studio export and concurrent spending checks. The interrupted media run was restarted in a disposable test library and completed all nine videos: pizza, daytime Moon, Spanish boat at both lengths, original/revised glass, original/revised supplied Moon script, and AI. All nine MP4s passed full decode, H.264/AAC dimensions and timing, and transcript/WebVTT checks. The long Spanish boat finished at 60 seconds. Both drawing revisions changed pixels while retaining identical AAC, captions, scene starts and duration. The ledger matched nine 30-credit starts, nine 20-credit masters and eighteen 1-credit text files; unsupported drawing rejection was free. All 6,593 decoded frames across the nine exports also passed the caption-margin check.

Reproducible evidence is under `.vidlash/acceptance/2026-12-19-final/`: `verify-2.log`, `post-merge-release-resumed.log`, `media-acceptance-resumed.log`, `evaluation-final/report.json`, `browser-downloads.log`, `browser-draft-clearing.log`, `offline-render-isolation.log`, `caption-margins-final.log` and `regular-server-check.log`. Initial failed and interrupted logs are retained separately. No export contains an existing user's material.

## Release boundary

Real payment collection remains disabled as requested. The ordinary local server's checkout check rejected a simulated purchase with 501 and left the balance unchanged. The local UX and rendered-media evidence above did not include a production payment migration. Physical phones, screen readers, actual learner comprehension, broad custom-art coverage and independent verification of arbitrary generated claims remain outside that evidence.

The connected runtime adaptation now preserves the offline SQLite/local-worker path and adds scoped Postgres jobs, private Blob artifacts, Inngest recovery and a prepared Vercel Sandbox snapshot for the Creator and teaching Studio. The snapshot runs system speech and the teaching animation renderer; explicitly enabled Anthropic writing handles custom lessons. Account artifact access expires after seven days, with durable cleanup retries for physical removal. This architecture supports a Vercel deployment without a persistent application worker host. Its implementation does not by itself establish a completed hosted release; follow [runtime deployment](../runtime-deployment.md).

The scoped lesson migration was applied and its restricted-role audit passed at 12:27 UTC on 19 December 2026; the runtime connection check also passed. Authorized private Blob put/get/delete, Sandbox authentication and a live Anthropic completion passed. The local PostgreSQL-engine regression suite exercises atomic charges, ownership, duplicate/FIFO admission, lease fencing, bounded retries, refunds, parent reuse, cancellation and cleanup acknowledgements. These component checks do not replace a deployed end-to-end render.

The Auth coordinator subsequently verified Google sign-in and email sign-in using actually delivered messages, reload persistence, independent sessions and local sign-out in both directions. Test Google/email sessions were signed out; existing accounts and Gmail content were preserved. VidLash email remains enabled. The separate Google-only request for SealByte does not change VidLash's Auth policy.

Crawler routes and private-page indexing headers are included in research commit `52878d7`. The coordinator published the narrow equivalent onto production `main` as `583a1b1`, preserving Auth commit `0764119`; comparison confirmed those Auth files were unchanged. Its production build, 14 Auth tests and local Googlebot HTTP checks passed. The deployment coordinator subsequently confirmed Vercel READY on that commit and passed the hosted Googlebot HTTP suite: the public homepage returns 200 with a canonical URL and no noindex directive; robots.txt and sitemap.xml return 200; the sitemap contains only the public homepage; robots rules exclude private routes; login, signup, error, account and auth-confirm responses carry noindex headers. That crawler publication is live and verified.

The cloud teaching snapshot subsequently passed English/Spanish speech, complete video decode, preview rendering and exact revision narration reuse. The full connected source was merged to `main`, but Vercel rejected the 19 December deployment because the team daily quota was exhausted. The owner chose the free plan and a coordinated 20 December retry. Confirmed production deployment, Inngest synchronization and hosted Creator/teaching Studio acceptance await that release window. Record those outcomes in the [runtime release evidence](../runtime-deployment.md#release-evidence-recorded-on-19-december-2026) before marking the full release deployed.

The final preparation pass also produced a successful local Vercel production build with all 78 generated function configurations inside the Hobby duration limit. Lesson, export and Inngest routes use 300 seconds and streaming. Eleven focused export tests cover bounded-memory temporary spooling, truncated reads, cancellation, descriptor cleanup, owner checks, plan expiry and exact debits. A real private-Blob cloud run produced and fully decoded a generated five-scene video and Classic revision, retained identical AAC/captions/timing, and verified both Sandboxes and artifact prefixes were cleaned. The ordinary local server was restored with payment simulation disabled. This is preparation and component evidence; the quota-blocked hosted release still needs the coordinated production acceptance.
