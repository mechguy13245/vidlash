-- Metadata only. A successful audit returns no rows. Run with the app login
-- or as the owner in the provisioning transaction, before enabling login.
WITH required(schema_name, table_name, privileges) AS (
  VALUES ('public','profiles','SELECT,INSERT,UPDATE'), ('public','projects','SELECT,INSERT,UPDATE'),
    ('public','pipeline_runs','SELECT,INSERT,UPDATE'), ('public','llm_calls','INSERT'),
    ('public','credit_plans','SELECT'), ('public','credit_ledger','SELECT,INSERT'), ('public','credit_purchases',''),
    ('vidlash','lesson_jobs','SELECT,INSERT,UPDATE,DELETE'),
    ('vidlash','lesson_starts','SELECT,INSERT,UPDATE,DELETE'),
    ('vidlash','lesson_attempts','SELECT,INSERT,UPDATE,DELETE'),
    ('vidlash','lesson_cleanup','SELECT,INSERT,UPDATE,DELETE')
  UNION ALL SELECT 'vidlash', social_table, 'SELECT,INSERT,UPDATE,DELETE'
    FROM (VALUES ('social_connections'), ('social_publications')) AS social(social_table)
    WHERE to_regclass('vidlash.' || social_table) IS NOT NULL
  UNION ALL SELECT 'vidlash','subscription_periods',''
    WHERE to_regclass('vidlash.subscription_periods') IS NOT NULL
), app AS (
  SELECT * FROM pg_roles WHERE rolname = 'vidlash_app'
), target AS (
  SELECT c.oid, c.relname, c.relrowsecurity, n.nspname
  FROM pg_class c JOIN pg_namespace n ON c.relnamespace = n.oid
  WHERE n.nspname IN ('public','vidlash','auth','storage','sealbyte','gateleaf','drizzle')
    AND c.relkind IN ('r','p','v','m','f')
), rights AS (
  SELECT coalesce(t.nspname, r.schema_name) AS area, t.oid, t.relrowsecurity, r.privileges, v.verb,
    has_table_privilege('vidlash_app', t.oid, v.verb) AS granted
  FROM target t FULL JOIN required r ON r.table_name = t.relname AND t.nspname = r.schema_name
  CROSS JOIN (VALUES ('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('TRIGGER'),('REFERENCES')) v(verb)
)
SELECT DISTINCT 'unexpected table privileges or missing RLS in ' || area AS failure FROM rights
WHERE oid IS NULL OR (privileges IS NOT NULL AND NOT relrowsecurity)
  OR granted IS DISTINCT FROM coalesce(verb = ANY(string_to_array(privileges, ',')), false)
UNION ALL SELECT DISTINCT 'unexpected column privileges in ' || t.nspname
FROM target t JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum>0 AND NOT a.attisdropped
LEFT JOIN required r ON r.schema_name=t.nspname AND r.table_name=t.relname
CROSS JOIN (VALUES ('SELECT'),('INSERT'),('UPDATE'),('REFERENCES')) v(verb)
WHERE has_column_privilege('vidlash_app',t.oid,a.attnum,v.verb) IS DISTINCT FROM (
  coalesce(v.verb = ANY(string_to_array(r.privileges, ',')),false)
  OR (t.nspname='vidlash' AND t.relname='subscription_periods' AND v.verb='SELECT'
      AND a.attname IN ('user_id','plan_id','starts_at','ends_at','revoked_at'))
)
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
)
UNION ALL SELECT 'unexpected sequence privileges' WHERE EXISTS (
  SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  CROSS JOIN (VALUES ('USAGE'),('SELECT'),('UPDATE')) v(verb)
  WHERE c.relkind='S' AND n.nspname IN ('public','vidlash','auth','storage','sealbyte','gateleaf','drizzle')
    AND has_sequence_privilege('vidlash_app',c.oid,v.verb) IS DISTINCT FROM
      (n.nspname='vidlash' AND c.relname='lesson_jobs_queue_number_seq' AND v.verb='USAGE')
)
UNION ALL SELECT 'missing lesson queue sequence' WHERE NOT EXISTS (
  SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE c.relkind='S' AND n.nspname='vidlash' AND c.relname='lesson_jobs_queue_number_seq'
);
