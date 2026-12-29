<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Evaluation inference provider

The user requires **AWS Bedrock for research and evaluation inference**. Do not use the application's direct Anthropic API key or load production credentials to fund evaluations. Use the explicit `--provider bedrock` path in `scripts/quality/record-human-topics.ts`, with an AWS region and Bedrock writer/reviewer model IDs. Keep the direct API key out of the evaluation process, preserve provider/usage provenance, and never fall back to direct Anthropic after a Bedrock failure. Mocked tests must use fixture credentials only.

## Payments

Read the [payments engineering handoff](docs/payments/README.md), the [Dodo regression history](docs/payments/dodo-history.md), and the [gateway acceptance checklist](docs/payments/gateway-acceptance.md) before changing checkout, billing, or a provider adapter. Keep the shared payments core and these references synchronized across VidLash, Gateleaf, and Siftwake.
