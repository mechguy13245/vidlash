# Generation backend

The script and scene pipeline from `../docs/ai-script-storyboard-agent-research.md`, built on the Claude API, Inngest and Supabase Postgres.

## Run it locally

```sh
npm run dev           # app on http://localhost:3001
npm run inngest:dev   # job runner + dashboard on http://localhost:8288
```

`INNGEST_DEV=1` must be in `.env`. Check what is live with `GET /api/health`.

Every provider is optional. Without a key, that part runs on a mock and the studio header says so:

| Key | Turns on | Mock without it |
|---|---|---|
| `ANTHROPIC_API_KEY` (or `ant auth login`) | All agents (Claude) | Deterministic scripts that pass the lint |
| `ELEVENLABS_API_KEY` + `ELEVENLABS_VOICE_*` | Real voice with word timings | Estimated word timings, no audio |
| `FAL_KEY` | Scene images | Frames from the example Shorts |
| `DATABASE_URL` (real password) | Postgres storage | In-memory store, lost on restart |
| `CLOUDINARY_*` | Permanent storage for generated media | Provider URLs (they expire) |

Before using Postgres, apply the migration: `npm run db:migrate` (adds `projects`, `pipeline_runs`, `llm_calls`).

## Pipeline (Inngest function `script-pipeline`)

Each stage is a memoized, retryable Inngest step. Code is in `lib/ai/agents/`.

1. **Ground**: Sonnet 5.5 with web search (up to 5 searches) writes research notes, then a structured fact sheet of atomic claims. Only claims whose URL was actually retrieved are kept.
2. **Angles**: 5–8 deliberately different angles, with typicality estimates; one is chosen.
3. **Hooks**: 12 candidates across at least four formulas.
4. **Judge**: a pass/fail rubric (7 criteria, reason before verdict) on every hook. The top 5 are then compared pairwise in both orders, and a win counts only when both orders agree.
5. **Hook choice**: with `hookChoice: "user"` the run pauses (`awaiting_input`) until `POST /api/runs/:id/hook`. It auto-picks the top hook after 24 h. The canvas uses `"auto"` for now.
6. **Write**: Opus 5.5 at high effort, with a cached prefix (role, rules, character bible, tone bible, annotated examples) and per-scene word budgets.
7. **Lint → critique → rewrite**: code checks run first (word budgets, banned phrases, digits in dialogue, emphasis words, unsourced on-screen numbers, unknown claims, exit hooks, reading grade). Only on failure does one critique and a targeted rewrite of the failing scenes follow.
8. **Verify**: every factual assertion is mapped to a claim. Scenes with unsupported or overstated claims are rewritten.
9. **Storyboard**: shot, camera, emotion, cue word, energy and voice tag per scene. Image prompts are assembled in code from frozen style and character blocks (`renderPrompt`).

Models per stage are in `lib/ai/models.ts`. Override with `VIDLASH_MODEL_<STAGE>`, for example `VIDLASH_MODEL_WRITER=claude-sonnet-5-5`. Every call's tokens and cost go to `llm_calls` and add up on the run (`costUsd`).

## Final video job (Inngest function `video-generation`)

Product flow (decided in `../docs/build-plan.md` §10): the user gets the script, edits it, picks a character, and presses **Make my video**. That button is the approval. Nothing is voiced or rendered before it, and the user never previews the voice. Each character has a fixed voice, chosen on the server.

**No lip-sync.** Characters appear as images with light motion. No avatar or talking-head models are used anywhere.

1. **Voice**: every scene in parallel, using ElevenLabs with word timestamps. Audio is uploaded to Cloudinary.
2. **Visuals**: one image per scene in parallel, using the fal queue polled with durable sleeps. The prompt is built from the storyboard and the character's frozen descriptor.
3. **Render**: FFmpeg (`lib/media/render.ts`, binary from `ffmpeg-static`) turns each scene into a 1080×1920 clip:
   - a slow push-in, plus a gentle bob on character shots;
   - the scene's voice;
   - burned-in captions: 2–6 words per page, the spoken word highlighted, the scene's keyword in brand red;
   - the hook's on-screen text from frame one.

   The clips are joined into one MP4 and uploaded to Cloudinary. A 35 s video renders in a few seconds locally.

The font is Archivo Black (`assets/fonts`, SIL OFL). **Verify the fal image model ids and their input fields** against fal's catalogue before launch.

## API

| Route | Does |
|---|---|
| `POST /api/scripts` | `{projectId, brief, character, voice, hookChoice}` → `{runId}` (202) |
| `GET /api/runs/:id` | Status, stage, progress, output, error, cost |
| `POST /api/runs/:id/hook` | `{hookId, spoken?}` resumes a paused run |
| `POST /api/videos` | `{projectId, character, captionStyle, scenes}` → `{runId}`. When the run is done, its output has `videoUrl` |
| `GET /api/plans` | Public. Credit packs from `credit_plans`, `usdPerCredit`, credit costs per step, `checkoutAvailable` |
| `GET /api/credits` | The user's balance and last 20 ledger rows. The first call grants the welcome credits |
| `POST /api/credits/checkout` | `{planId}`. Validates the plan, then returns 501 `checkout_unavailable` until a crypto provider is chosen |
| `POST /api/scenes/rewrite` | Rewrites one scene's text inline (same id, beat and budget) |
| `GET /api/health` | Which providers are live or mocked |
| `/api/inngest` | Inngest serve endpoint |

In production every route needs a Supabase session. Under `next dev` an anonymous owner is allowed.

## Not built yet

- Background music (the toggle was removed until there are licensed tracks).
- Check how long FFmpeg takes on Vercel for 60 s videos. If it's too slow, move rendering to a worker.
- Server-side credits ledger: credits are still client-side placeholders.
- Per-user rate limits.
- A hook-picker UI.
- Realtime updates: the canvas polls.
- The evaluation set and scorers from the research report.

## Credits

Pricing lives in `lib/billing/pricing.ts`, which both the server and the client use. It sets 1 credit = $0.10 and roughly 2× provider cost (see `../docs/build-plan.md` §10). A script costs 12 credits. A video costs 2 per scene plus 1 for the render, so a 60 s video is 25 credits in total.

- **Ledger:** `credit_ledger` is the only source of truth, and the balance is the sum of `delta`. Every row has a unique idempotency key: `grant:signup:<user>`, `spend:<runId>`, `refund:<runId>`, and later `purchase:<id>`. Retries therefore never charge, refund or grant twice.
- **Charging:** `/api/scripts` and `/api/videos` create the run, then charge it. Postgres takes a per-user advisory lock so the balance can't go negative. Without enough credits the route answers 402 with `code: "insufficient_credits"`, and the studio opens the credit screen.
- **Refunds:** a failed run is refunded in the Inngest `onFailure` handler before the run is marked failed. A job that can't be queued is refunded at once.
- **Packs:** the three packs are seeded in `drizzle/0003_credits.sql` ($1,000 / $5,000 / $10,000). `credit_purchases` is ready for checkout. When the provider exists, checkout creates a pending purchase and the provider's webhook marks it paid and adds the ledger row.
- **Welcome credits:** `STARTING_CREDITS` (50) are granted on the first balance read.

The client's balance is only a display copy. It refreshes from `GET /api/credits` on load and after every run.
