# Gallery voice mix

Every gallery surface plays the same nine clips. Each lesson keeps one narrator. The eight English lessons use four male and four female American English voices. The Spanish lesson uses Dora, a Spanish-language Kokoro voice.

| Lesson | Voice |
| --- | --- |
| How do rainbows form? | Bella (`af_bella`) |
| How many slices are left? | Heart (`af_heart`) |
| Why can you see the Moon by day? | Michael (`am_michael`) |
| ¿Por qué flotan los barcos? | Dora (`ef_dora`) |
| Why does a cold glass get wet? | Sarah (`af_sarah`) |
| What is AI? | Onyx (`am_onyx`) |
| Why does thunder come after lightning? | Fenrir (`am_fenrir`) |
| Why does metal feel colder than wood? | Nova (`af_nova`) |
| What makes bread rise? | Liam (`am_liam`) |

Kokoro-82M generated the voice tracks locally. Its timings drive the visible captions. The Spanish timings use the model’s durations for the phonemes in each spoken word. Each clip ends on the answer, with at least a second to see the last illustration after the voice finishes. The exported gallery files embed the audio and captions, so playback takes no model calls. [Kokoro voice catalog](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md)
