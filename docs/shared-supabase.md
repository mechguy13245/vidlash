# Shared Supabase boundaries

VidLash, SealByte and Gateleaf can use the same Supabase Auth identities. Each app owns its application data, permissions and browser sessions. Sharing a user ID does not grant membership or entitlements in another app. Sign in separately on each origin.

## Ownership agreed on December 19, 2026

| App | Tables and migrations | Files and sessions |
| --- | --- | --- |
| VidLash | Existing public tables listed below. Reserve `vidlash` for new tables. Runtime role `vidlash_app`. Keep the existing Drizzle journal unchanged. | Existing private `avatars` bucket. Lesson media lives on the VidLash host. Supabase’s host-scoped session cookie. |
| SealByte | `sealbyte` only, `sealbyte_app`, `sealbyte.schema_migrations` | Separate private Blob storage and host-only SealByte cookies. |
| Gateleaf | Currently local SQLite. Reserve `gateleaf`, `gateleaf_app` and `gateleaf.schema_migrations` for a future connection. | Local now. Reserve `gateleaf-private` if needed. Unique Gateleaf cookies. |

### Billing roles added on December 20, 2026

Each app's Dodo Payments billing rows live in its own schema with the same five tables (`billing_checkouts`, `billing_customers`, `billing_subscriptions`, `billing_periods`, `billing_events`) from the shared payments core. Each app has a separate billing role with no login until the owner sets a private password, and that login is used only as the app's `BILLING_DATABASE_URL`.

| App | Schema | Billing role | Migration |
| --- | --- | --- | --- |
| VidLash | `vidlash` | `vidlash_billing` (also calls `record_paid_month` and `revoke_paid_month`) | [billing.sql](../scripts/db/billing.sql) |
| Gateleaf | `gateleaf` | `gateleaf_billing` | `supabase/migrations/202612200001_gateleaf_billing.sql` in gateleaf-app |
| Siftwake | `siftwake` (new) | `siftwake_billing` | `supabase/billing.sql` in siftwake-app |

No billing role can use another app's schema, and the runtime roles (`vidlash_app`, `gateleaf_app`) gain no billing access. Test-mode and live-mode rows are kept apart by a `livemode` column; a test payment never grants live access.

Keep migrations scoped to the owning app. Avoid project resets, broad grants, shared account deletion and changes to shared Auth settings in individual app migrations. Use exact application origins for redirects. No project identifiers or credentials belong in source control.

## VidLash permissions

The server connects as `vidlash_app`. It has no schema creation, role management, RLS bypass or cross-app privileges in the audited schemas. Server operations still need ownership checks. The server is trusted across VidLash rows within the grants below. Never give its connection string to browsers. The helper policies target this role alone. Existing Auth API policies are unchanged.

| Legacy public table | Runtime rights |
| --- | --- |
| profiles, projects, pipeline_runs | Select, insert and update |
| credit_ledger | Select and insert |
| llm_calls | Insert |
| credit_plans | Select |
| credit_purchases | None. No runtime code uses this table. |

[Provisioning SQL](../scripts/db/vidlash-runtime.sql) creates the role without login and reserves the new schema. It was applied once inside a transaction on the existing project. It is separate from the legacy migration history. When provisioning a different instance, run the [audit](../scripts/db/check-runtime.sql) inside the same transaction. Investigate any rows it returns before enabling the login with a privately generated password. Grant access to new tables individually. Update the allowlist and checks in the same change.

Use the limited login for `DATABASE_URL`. Set `VIDLASH_DATABASE_CA_FILE` to the absolute path of the [Supabase root certificate](https://supabase.com/docs/guides/platform/ssl-enforcement) when the system trust store does not include it. Run `node scripts/db/check.mjs` from the project directory to verify permissions in a read-only transaction. It checks the actual login, role memberships, explicit table rights, row-level security flags, schema privileges, and the absence of grants on other apps’ tables. The audit covers the named schemas in the SQL. It does not test every extension or function, Auth redirect settings, or other installations.

Only the migration CLI should receive `VIDLASH_MIGRATION_DATABASE_URL`, either via the CLI environment or a private, owner-readable `~/.config/vidlash/migrations.env` outside the repository. It checks the project, host and database against the runtime URL. Review the SQL before running `npm run db:migrate`. The legacy migrations created shared objects including an Auth trigger. Do not replay them against an already configured project.

### Live verification

The original login could write to a sibling app. A local PostgreSQL rehearsal caught an intentional foreign grant, then passed after its removal. The live setup ran once under rollback before the final transaction. A fresh connection as the limited role passed the access audit. Synthetic project, pipeline, logging and zero-value ledger writes worked in a transaction that was rolled back. A subsequent read confirmed the test project was absent. The profile upsert was planned without inserting or reading any user record. The checkout now uses the new login. Any separately deployed environment needs its own credential update.

## Shared Auth rollout

VidLash uses Google at `/auth/callback` and email at `/auth/confirm`. The confirmation handler accepts the existing token hash links and PKCE codes. [Session-local logout](https://supabase.com/docs/reference/javascript/auth-signout) leaves other sessions active.

SealByte requested the same two paths on its own origin. Gateleaf currently needs no callbacks. Its future routes are `/auth/gateleaf/callback` and `/auth/gateleaf/confirm`. Keep unverified paths disabled. Before enabling a new app, coordinate additions to the [redirect allowlist](https://supabase.com/docs/guides/auth/redirect-urls). The current VidLash email template uses the shared Site URL, which cannot route confirmations to each app. Test the standard [ConfirmationURL](https://supabase.com/docs/guides/auth/auth-email-templates) flow across all active apps before changing the shared template. Verify new users, returning users, expired links, OAuth cancellation, cookie separation and local sign-out on each origin.

An existing trigger on shared `auth.users` creates a VidLash profile on every signup. It was present in the live catalog and remains unchanged. Neither sibling depends on it. Before opening additional signups, review removing that automatic cross-app write in favor of VidLash's own profile upsert after a user visits VidLash. That shared change requires a separate rollout, including sign-up testing and a rollback plan. No provider settings, templates, redirects, triggers or sibling application data were changed here.
