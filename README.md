# Vidlash Studio

A video studio frontend built with Next.js App Router and TypeScript. Dark workspace with a script editor, portrait/landscape formats, three caption styles, an editable storyboard, scene image uploads, audio uploads, video preview, and a saved video library.

## Studio frontend

- No AI keys or database are required for the homepage. The existing Supabase account setup remains separate.
- Scripts are split deterministically into editable scenes. There is no automatic AI script, image, avatar, or voice generation yet.
- Drafts and uploads live in browser IndexedDB. Save explicitly after editing. Settings includes JSON backup and restore. Browser data does not sync between devices.
- Preview and video export share a Canvas renderer. Export uses the browser MediaRecorder API at 30 fps with slow image zoom and captions. It renders in real time, supports up to 3 minutes, and produces WebM or MP4 according to browser support. Keep the tab open during export.
- Uploaded audio is included and cut at video end. No voice track is synthesized. Images are resized locally before saving.
- No API endpoints, database migrations, paid credits, AI provider calls, or remote project storage were added for the studio.

### Vercel

Import this repository as a Next.js project. Use `npm run build` and the default Next.js output settings. The studio route works without environment variables. Add the existing Supabase environment variables only when using the account/auth routes. Future AI integrations must use server-side keys.

### Frontend structure

- `components/studio/studio.tsx` — editor, library, settings, and export UI.
- `components/studio/icon.tsx` — original inline SVG interface icons.
- `lib/studio/project.ts` — typed scene model, script splitting, IndexedDB, image resizing.
- `lib/studio/render.ts` — shared canvas painter and local video encoder.
- `public/studio/` — sample photography from Unsplash ([forest](https://images.unsplash.com/photo-1441974231531-c6227db76b6e), [mountain](https://images.unsplash.com/photo-1464822759023-fed622ff2c3b)). These are sample assets, not generated project images.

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

`NEXT_PUBLIC_SITE_URL` is `http://localhost:3001`. Update it for deployment. New environments can start from `.env.example`.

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

In the Supabase project’s Auth URL Configuration, use `http://localhost:3001` as the development Site URL and allow `http://localhost:3001/auth/confirm`. Add the production origin and callback when deploying.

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
