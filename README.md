# VidLash

Ask a question or paste a script at [localhost:3001](http://localhost:3001). VidLash makes a narrated vertical MP4 with illustrations, captions and a transcript. Pick a target of 30 or 60 seconds for a question. A supplied script sets its own length. Actual duration follows the recorded speech.

## Run the local preview app

Use Node 22.23 or another Node 22 release with built-in SQLite enabled. The tested environment is an Apple silicon Mac with the Samantha system voice. On Linux the renderer expects `espeak-ng` on PATH or `VIDLASH_ESPEAK_PATH`. FFmpeg and FFprobe come from the installed Remotion renderer. The Mac installer uses Python 3, uv and curl.

```sh
npm ci
npm run setup:writer
npm run dev
```

The one-time writer setup retrieves pinned MLX packages and about 6 GB of model weights. Allow at least 13 GB of free space for installation. The download resumes completed chunks and verifies the weight digests before activation. On a smaller machine, `npm run setup:writer -- --small` installs a lighter model with weaker results. No API key is needed. After setup the default app generates on this computer.

You can skip model installation to use the four illustrated examples, 20 additional sourced lessons, supported fraction and pizza subtraction questions, and your own narration. On another host, set both `VIDLASH_CHAT_URL` and `VIDLASH_CHAT_MODEL` to a local OpenAI-compatible chat completion endpoint and its loaded model. Only loopback HTTP is accepted. This is a server setting. Choose a local engine if questions must stay on the machine.

- Start with **What makes bread rise?** for a curated lesson. Open **20 more topics with sources** for science, history and practical skills.
- Try **Which is larger, three quarters or two thirds?** for a worked comparison. The calculator supports positive proper fractions with denominators through 20. When the common denominator exceeds 60, the bars retain their original cuts and the equations show the equivalent fractions. Other questions go to the writer.
- Try **How does a bicycle change gears? Explain it to a beginner.** for a newly written lesson. Generated narration and diagrams can contain errors. Read the transcript and check claims before sharing. VidLash labels a matched prepared lesson. When the writer uses a related lesson for background, its reading links appear beside the result.
- Use **Use my script** to control every spoken word. Separate scenes with paragraph breaks. English and Spanish system narration are supported, with up to 2,000 characters.
- Ask for a change such as **Explain scene 2 using a different example.** You can also edit the transcript and submit it directly. Versions remain playable separately.
- Open **My videos** to return after a reload. Local videos stay in the browser library for seven days; clearing the site cookie ends that local access. Exporting an MP4, transcript or WebVTT requires an active paid plan and credits. Stop a running job from its progress screen. Delete completed videos from the library without deleting other versions.

## Operating modes

| Command | Effect |
|---|---|
| `npm run dev` | Local development on loopback port 3001. Paid providers and payment simulation are disabled. |
| `npm run build:offline` then `npm run start:offline` | Optimized build and local server with the same offline configuration. |
| `npm run try:script:offline -- "How do rainbows form?" 30` | Print a local script without starting the app. |
| `npm run try:video:offline -- 2 60` | Write a local sample to a temporary directory and check it. Indexes run from 0 to 3. |
| `npm run dev:connected` or `npm run build` and `npm start` | The configured account deployment path. It uses real database and generation services. Follow [runtime deployment](docs/runtime-deployment.md) before enabling it. |

The local creator works without Supabase, Inngest, Anthropic or a separate render worker. `/studio` opens the scene editor. Both flows use the same [credit policy](docs/credits-and-plans.md): 30 welcome credits, 30 per idea or revision, 20 per MP4 export and 1 per text export. Preview playback is free; clean exports require an active paid plan. Payment collection is disabled, so the regular local app cannot purchase a plan or export a master. Disposable offline test instances may explicitly enable `VIDLASH_TEST_BILLING=1` to simulate a paid month.

The local Studio workspace is saved in browser storage, its ledger and run records are in memory, and its completed videos use the seven-day library. Restarting the local server resets its test ledger. Pick Pop, Marker or Classic captions before rendering. Changing only captions on a finished quick video preserves its recorded voice and creates a separately charged revision.

The connected Creator and teaching Studio use scoped Supabase Postgres tables, private Vercel Blob artifacts, and Inngest jobs. A prepared Vercel Sandbox snapshot runs the same teaching animations, captions and system-speech renderer. Hosted Anthropic writing handles custom topics when explicitly enabled. Account videos remain available across function instances and page reloads, with access expiring seven days after creation. The existing SQLite queue and local worker remain the offline implementation. See the [deployment guide and verification status](docs/runtime-deployment.md) for setup, release checks and pending hosted acceptance.

## Narration

The local launcher checks `.vidlash/narration` for prepared recordings. You can also set `VIDLASH_NARRATION_DIR` in the launching shell to use a separate recording folder. The directory is excluded from deployments. Each file is a mono, 16-bit, 24 kHz PCM WAV. Its filename is the SHA-256 digest of the trimmed UTF-8 scene narration with whitespace collapsed to single spaces, followed by `.wav`. An operator can install recordings in this directory. The app never adds user recordings to the shared folder.

The offline app uses the prepared voice when every scene matches. If one or more lines change and a recording is missing, the entire video uses the system voice to keep the narrator consistent. The prepared recordings on this Mac cover all four example lessons at both lengths and the seven review walkthroughs. Reusing them needs no AWS credentials.

The hosted teaching renderer uses the snapshot's packaged `espeak-ng` voice for English and Spanish. Caption and drawing revisions reuse the owned parent's recording when the narration is unchanged. Snapshot preparation checks real speech, decoded playback and exact revision audio before producing a deployable snapshot. Hosted custom-topic writing sends text to Anthropic through the explicitly enabled writer; speech and teaching artwork are generated inside the Sandbox. The offline launchers and standalone sample-render command disable paid provider requests.

## Video evaluation and tracing

Run `npm run eval:shorts` for an offline check of the prepared videos. Follow the [Shorts evaluation protocol](docs/shorts-evals.md) to measure speech, compare new drafts or render review copies. Use the [Mastra tracing guide](mastra/README.md) to enable metadata-only tracing with `npm run start:traced` or to export evaluation scores later. Regular offline commands disable hosted tracing.

## Verification

```sh
npm run verify
npm run test:render
npm run benchmark:lessons -- --output .vidlash/benchmark/current.json
npm run review:lessons -- --report .vidlash/benchmark/current.json
```

The first command checks lint, types, offline isolation, job recovery, accounting and studio changes, including isolated connected-service tests and a local PostgreSQL engine. It then builds the app, inspects production file lists for private data and tests real HTTP requests against a temporary production-mode instance. These checks do not establish a working hosted deployment. The render matrix fully decodes ten videos and checks an eleventh caption revision for unchanged audio, captions and timing. The separate writing benchmark requires a local MLX installation and saves its progress. Its 30 prompts include common misconceptions and requests missing necessary information. Generation counts do not measure factual accuracy.

Custom artwork coverage and verification of arbitrary generated claims remain partial. Prepared examples and tested corrections do not establish factual accuracy for a new topic, and a generated transcript still needs review.

See [writer setup](docs/ai-setup.md), [runtime deployment](docs/runtime-deployment.md), the [verification record](docs/verification.md), [product plan](docs/product-plan.md), [backend guide](docs/backend.md) and [pilot protocol](docs/pilot.md).
