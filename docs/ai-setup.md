# Lesson writer setup

Run `npm run setup:writer` once on an Apple silicon Mac, then start the app with `npm run dev`. The installer uses Python 3, uv and curl. It checks the pinned model weights before marking the snapshot ready. The default is MLX Qwen3.5 9B at four-bit precision. `npm run setup:writer -- --small` installs Qwen3 4B Instruct. Use `VIDLASH_LESSON_MODEL=small` to select it when both are installed. Both engines can produce plausible errors.

The creator works without model weights for the four illustrated examples, the sourced lesson collection, supported fraction comparisons and exact scripts. To exercise that mode explicitly, export `VIDLASH_LESSON_MODEL=off` before starting the server.

For a different local model, set `VIDLASH_CHAT_URL` to the full loopback HTTP chat completions endpoint and `VIDLASH_CHAT_MODEL` to its model identifier. The adapter sends no credential and refuses redirects. Make sure the endpoint itself processes prompts locally. A local proxy to a paid provider could still send data and incur charges. No such endpoint is required for the included MLX writer.

## How answers are made

A supplied script takes precedence over question interpretation. Exact sample questions and known variants use prepared narration. Supported comparisons of proper fractions use integer arithmetic and a diagram showing the same quantities. For other questions the writer drafts narration, then builds scenes with diagram labels. The local search looks for distinctive terms in the curated collection. When a candidate is found, the model checks whether the original prepared narration answers the full request at the selected length. A match uses that script unchanged and discloses it. Otherwise a related lesson can supply background to the custom writer at either stage. A generated lesson remains labeled as generated even when related reading is available. The links cover the background material. They do not certify newly written claims.

The renderer accepts plain text and a short list of diagram formats. Invalid layouts fall back to a local illustration; narration stays in the captions instead of being repeated beneath the drawing. The fallback may be a generic symbol. An edit that changes the narration drops prior source attribution. Use the transcript controls to check a statement, hear its scene or correct it manually. The source library is limited, and unconstrained generation has known factual errors. Review before using a lesson in class.

## Optional development tools

The separate canvas studio can use a connected pipeline when explicitly enabled. Its live AI and media switches are described in [backend configuration](backend.md). Mastra and the example LiteLLM compose stack are separate developer tools. Neither is needed for this creator. The development commands for those tools remain in [package.json](../package.json).

For a reproducible writing test use [the verification guide](verification.md). Both `npm run try:script:offline` and the benchmark disable the HTTP model adapter and use the directly installed MLX model. Prepared lessons remain available without a model. The review-pack command forces local rendering with system speech, paid media and trace export disabled. Benchmark and review fingerprints cover the lesson source tree recursively, their command code and pinned dependencies, so source changes invalidate previously saved results.
