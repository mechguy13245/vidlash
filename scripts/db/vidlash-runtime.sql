-- Apply once as the owner, inside a transaction. This role starts with no
-- login. Provision credentials privately only after verifying the grants.
-- Existing public tables retain their names and ownership. Never grant a
-- browser role membership or use a schema-wide grant in this shared project.
CREATE ROLE vidlash_app NOLOGIN NOINHERIT CONNECTION LIMIT 8;
CREATE SCHEMA vidlash;
REVOKE ALL ON SCHEMA vidlash FROM PUBLIC;
GRANT USAGE ON SCHEMA vidlash, public TO vidlash_app;
ALTER ROLE vidlash_app SET search_path = pg_catalog, public, vidlash;

-- The backend checks request ownership. RLS remains enabled and policies for
-- Supabase API roles are unchanged. Table privileges narrow the allowed verbs.
GRANT SELECT, INSERT, UPDATE ON public.profiles, public.projects, public.pipeline_runs TO vidlash_app;
GRANT SELECT, INSERT ON public.credit_ledger TO vidlash_app;
GRANT SELECT ON public.credit_plans TO vidlash_app;
GRANT INSERT ON public.llm_calls TO vidlash_app;

CREATE POLICY vidlash_runtime ON public.profiles FOR ALL TO vidlash_app USING (true) WITH CHECK (true);
CREATE POLICY vidlash_runtime ON public.projects FOR ALL TO vidlash_app USING (true) WITH CHECK (true);
CREATE POLICY vidlash_runtime ON public.pipeline_runs FOR ALL TO vidlash_app USING (true) WITH CHECK (true);
CREATE POLICY vidlash_runtime ON public.credit_ledger FOR SELECT TO vidlash_app USING (true);
CREATE POLICY vidlash_runtime_insert ON public.credit_ledger FOR INSERT TO vidlash_app WITH CHECK (true);
CREATE POLICY vidlash_runtime ON public.credit_plans FOR SELECT TO vidlash_app USING (true);
CREATE POLICY vidlash_runtime ON public.llm_calls FOR INSERT TO vidlash_app WITH CHECK (true);
