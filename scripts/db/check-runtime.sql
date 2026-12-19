-- Metadata only. A successful audit returns no rows. Run with the app login
-- or as the owner in the provisioning transaction, before enabling login.
WITH required(table_name, privileges) AS (
  VALUES ('profiles','SELECT,INSERT,UPDATE'), ('projects','SELECT,INSERT,UPDATE'),
    ('pipeline_runs','SELECT,INSERT,UPDATE'), ('llm_calls','INSERT'),
    ('credit_plans','SELECT'), ('credit_ledger','SELECT,INSERT'), ('credit_purchases','')
), app AS (
  SELECT * FROM pg_roles WHERE rolname = 'vidlash_app'
), target AS (
  SELECT c.oid, c.relname, c.relrowsecurity, n.nspname
  FROM pg_class c JOIN pg_namespace n ON c.relnamespace = n.oid
  WHERE n.nspname IN ('public','vidlash','auth','storage','sealbyte','gateleaf','drizzle')
    AND c.relkind IN ('r','p','v','m','f')
), rights AS (
  SELECT coalesce(t.nspname, 'public') AS area, t.oid, t.relrowsecurity, r.privileges, v.verb,
    has_table_privilege('vidlash_app', t.oid, v.verb) AS granted
  FROM target t FULL JOIN required r ON r.table_name = t.relname AND t.nspname = 'public'
  CROSS JOIN (VALUES ('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('TRIGGER'),('REFERENCES')) v(verb)
)
SELECT DISTINCT 'unexpected table privileges or missing RLS in ' || area AS failure FROM rights
WHERE oid IS NULL OR (privileges IS NOT NULL AND NOT relrowsecurity)
  OR granted IS DISTINCT FROM coalesce(verb = ANY(string_to_array(privileges, ',')), false)
UNION ALL SELECT 'unsafe runtime role' WHERE NOT EXISTS (
  SELECT 1 FROM app WHERE NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls OR rolinherit)
    AND NOT has_database_privilege(oid, current_database(), 'CREATE')
)
UNION ALL SELECT 'role membership' WHERE EXISTS (
  SELECT 1 FROM pg_auth_members WHERE member = (SELECT oid FROM app)
    OR (roleid = (SELECT oid FROM app) AND member IN (SELECT oid FROM pg_roles WHERE rolname IN ('anon','authenticated','authenticator','service_role','sealbyte_app','gateleaf_app')))
)
UNION ALL SELECT 'foreign schema access or DDL permission' WHERE EXISTS (
  SELECT 1 FROM pg_namespace WHERE
    (nspname IN ('sealbyte','gateleaf','auth','storage','drizzle') AND has_schema_privilege('vidlash_app', oid, 'USAGE'))
    OR (nspname IN ('public','vidlash','sealbyte','gateleaf','auth','storage','drizzle') AND has_schema_privilege('vidlash_app',oid,'CREATE'))
)
UNION ALL SELECT 'missing application schema' WHERE NOT (
  has_schema_privilege('vidlash_app','public','USAGE') AND has_schema_privilege('vidlash_app','vidlash','USAGE')
);
