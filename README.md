# VidLash Studio

VidLash turns any topic into a 30–60 second vertical explainer video taught by a character. The studio is a node canvas: Topic → Script → Character & voice → one node per scene → Render & export. See `../docs/build-plan.md` (outside this repo) for the full plan.

## Studio frontend (current state)

- **Demo mode:** every AI step is simulated by `lib/canvas/mock-engine.ts`, which has the same shape as the planned Mastra agents and the scene workflow. No model or paid API is called.
- **Canvas:** React Flow (`@xyflow/react` v13) with fixed left-to-right edges. Node positions and the whole project are saved in localStorage (`vidlash-canvas-v1`) through a Zustand store (`lib/canvas/store.ts`).
- **Scene regeneration:** each scene stores a hash of its inputs (dialogue, visual cue, character and voice). If the inputs change, only that scene is marked out of date and needs regenerating.
- **Hybrid lip-sync:** only the hook and the outro get a talking clip. Credit costs in `lib/canvas/presets.ts` are placeholders until the Milestone 0 cost measurements.
- **Previews:** the voice preview uses the browser's speech engine. The export node's preview player is a stand-in for the Remotion Player. MP4 rendering is not connected yet.
- **Legacy code removed:** the earlier browser-only studio (`components/studio`, `lib/studio`) has been deleted. Its old styles still live in `app/globals.css` and can be pruned later.

### Frontend structure

- `components/canvas/canvas-app.tsx`: canvas, top bar, toast.
- `components/canvas/*-node.tsx`: the five node types.
- `components/canvas/preview-player.tsx`: 9:16 preview with word-by-word captions.
- `components/canvas/canvas.css`: canvas styles (`vc-` prefix).
- `lib/canvas/`: types, presets, store, and the mock engine.
- `components/ui/`: shadcn-style UI components. `auth-section-2.tsx` is the sign-in and sign-up page (`/login`, `/signup`), with Google sign-in and email/password.

### Styling

`app/globals.css` loads Tailwind v4's theme and utilities but **not** Preflight, so the existing pages keep their look. The original global styles are in `app/legacy.css`, imported into a `legacy` layer below Tailwind utilities, so Tailwind classes win in new components. shadcn's CLI hasn't been run; running `shadcn init` would rewrite `globals.css` and add Preflight, so review its changes first.
- `public/studio/`: sample Unsplash photos used as placeholder scene visuals.

## Existing Supabase setup

Next.js App Router, TypeScript, Supabase Auth and Storage, and Drizzle ORM with PostgreSQL.

Adapted from the official [Supabase Next.js user-management tutorial](https://supabase.com/docs/guides/getting-started/tutorials/with-nextjs).

## Run

Requires Node.js 22.

```sh
npm ci
npm run dev
```

Open [localhost:3001](http://localhost:3001). If that port is busy, use `npx next dev --port 3002`.

## Environment

The supplied project URL, publishable key, and server-only secret key are saved in the Git-ignored `.env`. The browser uses only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The secret key is stored as `SUPABASE_SECRET_KEY` and is available for future server-side integrations.

`DATABASE_URL` uses the supplied shared transaction pooler. Replace `[YOUR-PASSWORD]` with the database password, URL-encoding special characters in the password. A Supabase API secret key is separate from the Postgres password.

`NEXT_PUBLIC_SITE_URL` is `http://localhost:3001`. In production it is `https://app.vidlash.si`. New environments can start from `.env.example`.

## Database

Drizzle owns the migration history in `drizzle/`. The schema defines profiles with an existing foreign-key reference to Supabase Auth, a unique optional username, and owner-scoped row-level policies. The second migration adds the signup trigger and the private avatar bucket with per-user folder policies.

After configuring the database password, apply the migrations:

```sh
npm run db:migrate
```

For future schema changes:

```sh
npm run db:generate
npm run db:migrate
```

`npm run db:studio` opens Drizzle Studio when the database is configured. Transaction-pooler connections use `prepare: false`.

Server-side profile reads and writes use Drizzle and always scope access to the verified Supabase user ID. The browser uses Supabase for authentication and owner-restricted avatar uploads. Profile images are restricted to JPG, PNG, or WebP files up to 2 MB. Uploads are saved to the profile when the user presses Save profile.

## Auth configuration

In the Supabase project’s Auth URL Configuration, use `http://localhost:3001` as the development Site URL and allow `http://localhost:3001/auth/confirm`. For production, set the Site URL to `https://app.vidlash.si` and allow `https://app.vidlash.si/auth/confirm`. Add `https://app.vidlash.si/**` too if Google sign-in redirects there.

For the Confirm signup email template, use the supplied template in `supabase/auth/email/confirmation.html`, which points to:

```text
{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email
```

The app includes login/signup, email confirmation, protected account/profile editing, avatar upload, and sign-out. The Next.js proxy refreshes cookie-based sessions.

## Checks

```sh
npm run lint
npm run typecheck
npm run build
```

The database migration needs the real Postgres password. Authenticated database and avatar flows require those migrations to be applied.

## Structure

- `app/login/` — password authentication.
- `app/account/` — protected account page and Drizzle profile actions.
- `app/auth/` — confirmation and sign-out routes.
- `lib/supabase/` — browser/server clients and session refresh.
- `lib/db/` — Drizzle schema and lazy server-only connection.
- `drizzle/` — SQL migrations and snapshots.
- `scripts/migrate.ts` — migration runner.

## Shared VidLash branding

The app matches the standalone `vidlash-landing` repository: warm paper `#faf7f2`, dusty rose `#ead0c9`, crimson `#c8203a`, and near-black ink `#211a17`. Archivo Black is served locally for the wordmark and display headings, with Geist for editor controls and body text. `components/brand.tsx` shares the wordmark across the studio and account routes.

The welcome banner uses the same original rose film-studio artwork as the landing page (`public/studio/hero-studio.webp`). The favicon matches the landing page as well. The built-in bold caption preset uses crimson and Archivo Black in both preview and exported video. No Supabase credentials or database schema changes are involved in the branding update.

## AI framework setup

Mastra and LiteLLM have been initialized without sample agents or application logic. See [AI setup](docs/ai-setup.md) and [Mastra structure](mastra/README.md). Docker is required to run the separate LiteLLM gateway.
