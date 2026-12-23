# Hosted narration and spoken captions

VidLash uses one actor for a whole lesson. Sarvam Bulbul v4 Flash handles explainers and documentaries. Tutor and story lessons can use ElevenLabs when its configured voices can generate audio on the production account. If a provider fails, the other provider can record the complete lesson when it has an approved voice. Caption and illustration revisions reuse the existing narration and its timing.

## American English voice selection

| Use | Sarvam | ElevenLabs shortlist |
| --- | --- | --- |
| General explanation | Sarang, `sarang_en_narration` | Eddie (`l7kNoIfnJKPg7779LI2t`), clear for technical explanations |
| Documentary | Girish, `girish_en_documentary` | Elara (`WQP7cQUF5aAS6Axh5yaa`), measured narration |
| Fractions and guided practice | Configured American voice or Sarang | Talia (`OZ0L6eISlOejga3XjDFt`), gentle guide |
| Story or personal topic | Configured American voice or Sarang | Darian (`gOupLcAkjEnguROwi4oS`), grounded storyteller |

Sarvam's English locale is `en-IN`. It governs text normalization. Check pronunciation on each voice and on representative scripts before enabling it. Sarang and Girish ranked US on the whole recording and both halves on three separate audition scripts each. This was an automated CommonAccent test against a US control and the prior Aparna and Shubh recordings. The result is a screening signal. Proper names, local terms and some numbers still warrant a listening check. [Sarvam TTS best practices](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/best-practices)

The ElevenLabs shortlist uses Infinity replacements and educator, narrator and technical voice descriptions. ElevenLabs documents the retirement of the previous default voices on December 31, 2026. Keep legacy voice IDs out of new configuration. [ElevenLabs default and Infinity voices](https://elevenlabs.io/docs/help-center/product/voices/my-voices/what-are-default-voices) · [Teacher voice library](https://elevenlabs.io/voice-library/teacher) · [Technical voice library](https://elevenlabs.io/voice-library/technical)

The supplied key produced timestamped PCM on a legacy control voice using Flash v2.5. The same endpoint returned HTTP 402 for Talia with both tested models. Voice inventory queries and the separate forced-alignment endpoint were also denied. Keep ElevenLabs disabled until the account can generate a sample with each configured Infinity voice and that sample passes the accent and timing check. Test Flash v2.5 for a low-latency baseline, then compare with v4 and Multilingual v2 on the same lesson when the account allows them. The hosted pipeline needs text-to-speech permission for generation. Voice inventory permission is useful for researching the account catalog. [ElevenLabs models](https://elevenlabs.io/docs/overview/models) · [Text to speech with timestamps](https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps)

## Keep captions on the finished recording

ElevenLabs returns character boundaries beside the audio. Sarvam runs Saaras v4 word timestamps on the generated WAV. The mapping keeps the author's script text, including when recognition expands a contraction or writes a denominator such as “eighths” differently. A transcript mismatch can retry recognition on the same recording in a second mode. If the recording still cannot be matched to the script, the job tries a configured alternate provider for the whole lesson or fails with the normal refund. [Sarvam word timestamps](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/how-to/word-level-timestamps)

The application gives the renderer bounded 24 kHz mono PCM WAVs and timing files. Speech keys stay in the app. Video rendering, VTT delivery and revision audio use the same frame clock. The final illustration stays visible for at least 400 ms after the hosted recording. VTT, AAC and exact word boundaries are retained across caption and illustration revisions. Earlier videos can still be revised with the timing they already have.

The demo refresh script validates clips against their original lesson fixtures, renders the new speech and caption layout, and checks output dimensions, codecs, and audio and VTT duration. The workflow stages site-ready files outside the public tree. Spanish demos preserve their Spanish recording. See [short video closure](short-video-closure.md) and [deployment](../runtime-deployment.md).
