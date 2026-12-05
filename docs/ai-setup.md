# AI framework initialization

Setup only. No agent, application, or video generation logic has been added.

## Mastra

- `@mastra/core` runtime package and `mastra` CLI installed through npm.
- Official CLI initialized `mastra/index.ts` with an empty `Mastra` instance, with examples and observability disabled.
- Empty tracked folders: `agents/`, `tools/`, `workflows/`, `scorers/`.
- Next.js treats `@mastra/*` as server-external packages.
- Local output and database files are ignored by Git.

```sh
npm run mastra:dev
npm run mastra:build
```

Studio uses port 4111. No models, providers, prompts, storage adapters, or agents are registered yet.

## LiteLLM

LiteLLM is a separate gateway service, not a JavaScript package embedded into Next.js. `compose.litellm.yaml` pins the official `ghcr.io/berriai/litellm:v1.112.1` image and binds port 4000 to loopback only.

`infra/litellm/config.yaml` has an empty `model_list`. Add approved model aliases and upstream provider environment variables there later. The local gateway configuration does not use the Supabase database.

An ignored `.env.litellm` has been initialized locally with a generated gateway master key. `.env.litellm.example` documents the variable for other environments. Keep gateway credentials separate from the app's existing Supabase credentials. The compose command reads only `.env.litellm`.

With Docker and Docker Compose installed:

```sh
npm run litellm:up
npm run litellm:logs
npm run litellm:down
```

Docker is not installed on the current machine, so the gateway has not been started or tested against a live model.

## Future connection

The app's ignored `.env` and tracked `.env.example` include:

- `OPENAI_BASE_URL=http://localhost:4000/v1`
- `OPENAI_API_KEY=` — supply a LiteLLM access key later. This is not an upstream OpenAI provider key.

These are server-only variables. No `NEXT_PUBLIC_` AI secrets are introduced. Mastra's model-router configuration supports this OpenAI-compatible base URL when agents are added later. No routing calls are made by this initialization.

For deployment, host LiteLLM as a separate service and point `OPENAI_BASE_URL` at its HTTPS `/v1` URL. The Vercel Next.js deployment does not run the Docker gateway.

References: [Mastra CLI](https://mastra.ai/reference/cli/mastra), [Mastra + Next.js](https://mastra.ai/integrations/frameworks/next-js), [LiteLLM configuration](https://docs.litellm.ai/docs/proxy/configs), [LiteLLM deployment](https://docs.litellm.ai/docs/proxy/docker_quick_start).
