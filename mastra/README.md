# Mastra Platform traces

Open [Mastra Platform](https://projects.mastra.ai/) and select the VidLash project. In Observability, filter for the service `vidlash`. Search for `vidlash.lesson.generate` and expand a trace to see each stage. A prepared script skips the writing step. Consecutive animation updates share one span. The local Studio also reports script, asset and video operations. Video operations can enqueue a separate lesson render.

## Run locally

Use `npm run dev:traced` or run `npm run build:offline` once followed by `npm run start:traced`. These modes use the existing local writer and renderer and explicitly enable outbound trace metadata. The normal offline launchers disable the exporter even if the calling shell has a Platform token. The optional connected Next.js server can use the same lesson instrumentation with `VIDLASH_TRACE_EXPORT=mastra` and both server-side settings. The separate connected cloud worker pipeline has no new tracing integration.

The traced launchers read `MASTRA_PLATFORM_ACCESS_TOKEN` and `MASTRA_PROJECT_ID` from the process environment or, if both are absent, from `~/.config/vidlash/mastra.env`. The local file should be readable only by its owner, with one assignment per line. Replace the token there after rotating it, then restart the traced server. Never place the token in client code, a committed file or a public environment variable. A [Platform access token](https://mastra.ai/docs/mastra-platform/observability/overview) provides observability access. Model inference uses a separate [Gateway service](https://mastra.ai/docs/mastra-platform/gateway/overview) that these commands leave disabled.

Run `npm run trace:check` to send one connection trace and verify that the project returns it. Run `npm run test:traces` for an offline check with an intercepted network transport and dummy credentials.

## What leaves the machine

The [server adapter](../lib/server/traces.ts) exports timing, task and phase names, completion state, requested duration, revision flag, lesson mode and scene count. A failure records a fixed message. It omits prompts, title, narration, video, source links, owner and library IDs, raw exceptions, credentials and paths. Export is buffered and best effort. A network failure or an abrupt shutdown may lose events. Inspect the Platform after a test run. A successful render alone cannot confirm ingestion.

## Evaluation later

`npm run eval:shorts` keeps the report local. To explicitly send per-case traces and numeric scores later, use `npm run eval:traced`. The default covers both lengths for all 24 prepared topics. Add `-- --speech --pack .vidlash/narration` for caption measurements with matching installed recordings. Add `-- --drafts <directory> --only demo,quiz` for fixed saved drafts. This command exports the case slug, response check, fraction of scenes with a visual plan and, when measured, fraction of readable cues. Scores range from zero to one. They do not grade factual accuracy, watch time or learning. Text stays in the local report, so a future content judge will need that local input.

See the [evaluation protocol](../docs/shorts-evals.md) for commands, limitations and measurements. The standalone Mastra Studio scaffold is independent of the Next.js trace exporter.
