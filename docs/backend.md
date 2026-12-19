# VidLash backend

## Default local server

`npm run dev` and `npm run start:offline` launch Next on loopback. Both block the connected database and provider paths. The main composer and the advanced studio work without an Inngest daemon. The production-mode rehearsal uses `npm run build:offline` before `npm run start:offline`. Keep build and start modes paired so client-side configuration matches the server.

The local creator needs one persistent Node 22 host with a private, writable directory, an installed speech engine, SQLite and the Remotion FFmpeg binaries. Set `VIDLASH_DATA_DIR` to a directory outside the web root on that host. The default is `.vidlash/`. Avoid ephemeral or multi-host deployments for this implementation. A separate Next process pointing at the same local disk shares the queue lease. The studio's local ledger and draft run records only exist in memory.

## Lesson API

| Endpoint | Behavior |
|---|---|
| GET /api/lessons | Initializes the browser session. Returns owned jobs, whether a writer is available and the examples. |
| POST /api/lessons | Accepts a client UUID `id`, a `prompt` of 2–1,000 characters, `duration` of 30 or 60 and optional `notes` or `parentId`. Notes supply exact spoken text. A parent creates a separate revision. A successful start costs 30 credits. |
| GET /api/lessons/{id} | Returns status, current stage, progress and available script information. |
| PATCH /api/lessons/{id} | Replaces optional feedback on an owned, completed video. The only field is `feedback`, with value `helpful`, `unclear`, `inaccurate` or null to remove it. |
| DELETE /api/lessons/{id}?cancel=1 | Stops and removes a queued or active job. A render finishing first returns 409. |
| DELETE /api/lessons/{id} | Removes a finished video and its local artifacts. Other versions are independent. |
| GET or HEAD /api/lessons/{id}/{file} | Serves only a watermarked preview at video.mp4, or poster.jpg. A single byte range supports seeking. Direct transcript and caption requests return 404. |
| POST /api/exports | Requires an active paid month, sufficient credits and ownership. Returns video.mp4 for 20 credits, or transcript.txt / captions.vtt for 1 credit each. Retain the idempotency key on a failed response. |
| GET /api/examples/{index} | Public preview of illustration 0 through 3. |
| GET /api/health | Returns effective writer, media, storage and worker modes. |

Offline requests use an HTTP-only same-site browser cookie; the local database stores its digest. Keep the cookie on subsequent requests, including media requests. Treat a shared browser profile as shared access. Closing a tab leaves the cookie intact. Sign-out clears the browser token, and the local library has no recovery link after that token is lost. Connected creation and exports instead require the authenticated account and keep its jobs in the separate accounts directory. Signing in again as that same account restores access until expiry. Configure a correct HTTPS `NEXT_PUBLIC_SITE_URL` for a connected site.

Reuse the submitted UUID when a response is lost. Repeating a request returns the existing record. Reusing the same ID for different content returns 409. A different browser cannot read or revise that job. Invalid input returns 400 or 422 and never starts a render. Missing files, expired records and foreign jobs return 404. The request body limit is 24,000 bytes. The queue admits three active jobs per library, ten overall, and up to 30 starts per library or 120 overall in an hour. A busy queue returns 429. These local limits do not provide identity-based abuse protection for a public service.

## Rendering and retention

1. The author handles exact scripts, worked comparisons, sample and sourced lessons before calling the [local writer](ai-setup.md). The optional chat endpoint accepts loopback HTTP only, receives no provider key and cannot redirect. MLX runs in an isolated Python child with offline mode set. Model output supplies text and diagram labels. The renderer draws from local shapes and never executes model code.
2. The worker claims the oldest job inside a SQLite transaction. Heartbeats renew the lease every 15 seconds. Each attempt writes to a fresh private directory. The lease becomes stale after 90 seconds. After two interrupted attempts the job enters a failed state. A cancelled worker drains to its next checkpoint and cannot publish a partial result.
3. The renderer records one voice clip per scene. It can reuse a matching clip from an owned parent, including the same effective speech settings. It estimates phrase boundaries from recorded audio, builds illustrations and captions, then encodes H.264 and AAC. The final probe checks dimensions, frame rate and audio/video agreement before the status becomes ready.
4. Reads and submissions wake the worker. The local launchers also set `VIDLASH_WORKER=1` for startup recovery and a sweep every 30 seconds. Stored jobs expire after seven days. An offline server cannot run cleanup until restarted. The time limit covers the working library, including cached audio. Downloaded copies and explicit test exports remain with their recipients.

The optimized build checks every production file trace for private job data. Run `npm run test:privacy` after any custom build. Never publish the working directory or copy the development database into an app image.

For a backup, stop writes or use a SQLite-consistent backup method. Include the private artifact directories. Keep backups under the same privacy and retention controls as the app. For a local rollback, stop admission, let active encodes finish, preserve the directory, restore the prior application build, then check an existing download and make a fresh sample before resuming.

## Optional advanced studio

The canvas uses `POST /api/scripts`, `POST /api/assets`, `POST /api/videos`, `POST /api/scenes/rewrite` and `GET /api/runs/{id}`. The client generates an `Idempotency-Key` per billable action and retains it through retries. The server scopes each key to owner, project and job kind. A conflicting body returns 409. API callers omitting the header create an independent action per submission.

- A script takes the project UUID, brief, character and voice. Local mode calls the lesson author and produces editable scenes. Only the connected script worker uses the research, hook selection, writing, critique, verification and storyboard pipeline. See `lib/inngest/functions.ts` for stage order.
- Asset requests carry the character, ordered scenes and optionally the script run, prior asset run, requested remakes and displayed cost. Voice keys include dialogue, voice, speed and direction. Image keys follow the visual inputs. A stale quote or outdated revision can be rejected before charging.
- Video requests must include character, project, current assets run, script run when available, ordered scenes and caption style. Local exports use the private library. Remote exports use Remotion and the configured provider storage. The local preview estimates timing. The final local MP4 uses real system speech.
- `GET /api/credits` shows the ledger, current balance and paid entitlement. An initial grant provides 30 credits. Checkout is disabled until a payment gateway is integrated. Only an offline instance explicitly launched with `VIDLASH_TEST_BILLING=1` can simulate a paid month; the regular launcher does not enable it.
- Both creators charge 30 credits to start an idea or revision. Studio assets and preview renders are included. MP4 exports cost 20 credits and text exports cost 1 credit each, with an active paid plan required. Failed work is refunded using a per-run key; queued lesson cancellations are also refunded. See [credits and plans](credits-and-plans.md) for retry, expiry and renewal rules.

## Connected configuration

This is a separate deployment path that can incur costs. Use `npm run dev:connected` for an intentionally configured workspace. The legacy connected worker uses `npm run inngest:dev` with `INNGEST_DEV=1`. A hosted worker needs its own event and signing keys. Only migrate an authorized Postgres target. A connected deployment also needs Supabase authentication, the correct site URL and durable private storage for the main creator.

The connected studio checks for enabled AI and media, an Anthropic key, ElevenLabs, fal and all three Cloudinary settings. Neither credentials alone nor a model override enables those providers. `VIDLASH_OFFLINE=1` blocks both live switches and forces memory storage for the studio. `VIDLASH_AI_MOCK=1` overrides `VIDLASH_AI_LIVE=1`. The sandbox path additionally needs Vercel authentication and a Blob token. `npm run build` prepares the Remotion bundle for connected rendering. Use separate staging evidence before relying on hosted auth, payments, providers, storage policies or real-account refunds.
