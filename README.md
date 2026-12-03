# Vidlash

Next.js App Router, TypeScript, Supabase Auth and Storage, and Drizzle ORM with PostgreSQL.

Adapted from the official [Supabase Next.js user-management tutorial](https://supabase.com/docs/guides/getting-started/tutorials/with-nextjs).

## Run

Requires Node.js 22.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3001).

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
