-- VidLash-only owner migration. Do not replay the legacy Drizzle journal.
BEGIN;

CREATE TABLE IF NOT EXISTS vidlash.lesson_jobs (
  owner text NOT NULL,
  id uuid NOT NULL,
  queue_number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '7 days',
  request_hash text NOT NULL,
  job jsonb NOT NULL,
  parent jsonb,
  parent_id uuid,
  state text NOT NULL CHECK (state IN ('queued','running','done','failed')),
  charge uuid UNIQUE,
  attempt_id uuid,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 2),
  PRIMARY KEY (owner,id),
  CHECK (expires_at > created_at)
);
CREATE INDEX IF NOT EXISTS lesson_jobs_queue ON vidlash.lesson_jobs(state,created_at,queue_number);
CREATE INDEX IF NOT EXISTS lesson_jobs_library ON vidlash.lesson_jobs(owner,created_at);
CREATE INDEX IF NOT EXISTS lesson_jobs_parent ON vidlash.lesson_jobs(owner,parent_id);
CREATE UNIQUE INDEX IF NOT EXISTS lesson_jobs_attempt ON vidlash.lesson_jobs(attempt_id) WHERE attempt_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS vidlash.lesson_starts (
  owner text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS lesson_starts_created ON vidlash.lesson_starts(created_at);

-- Deliberately no owner, prompt, lesson, or cascading job FK: cancellation
-- removes user content while retaining the information needed to stop/erase.
CREATE TABLE IF NOT EXISTS vidlash.lesson_attempts (
  id uuid PRIMARY KEY,
  state text NOT NULL CHECK (state IN ('running','draining','done','stopped')),
  lease_until timestamptz NOT NULL DEFAULT now() + interval '90 seconds',
  sandbox jsonb,
  launch_pending boolean NOT NULL DEFAULT false,
  cleanup_after timestamptz NOT NULL DEFAULT now(),
  manifest jsonb,
  CHECK (sandbox IS NULL OR jsonb_typeof(sandbox) = 'object')
);
CREATE INDEX IF NOT EXISTS lesson_attempts_lease ON vidlash.lesson_attempts(state,lease_until);

CREATE TABLE IF NOT EXISTS vidlash.lesson_cleanup (
  attempt_id uuid PRIMARY KEY REFERENCES vidlash.lesson_attempts(id),
  retry_at timestamptz NOT NULL DEFAULT now(),
  failures integer NOT NULL DEFAULT 0 CHECK (failures >= 0),
  claim uuid
);
CREATE INDEX IF NOT EXISTS lesson_cleanup_due ON vidlash.lesson_cleanup(retry_at);

ALTER TABLE vidlash.lesson_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE vidlash.lesson_starts ENABLE ROW LEVEL SECURITY;
ALTER TABLE vidlash.lesson_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE vidlash.lesson_cleanup ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE vidlash.lesson_jobs, vidlash.lesson_starts,
  vidlash.lesson_attempts, vidlash.lesson_cleanup FROM PUBLIC, anon, authenticated, vidlash_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE vidlash.lesson_jobs, vidlash.lesson_starts,
  vidlash.lesson_attempts, vidlash.lesson_cleanup TO vidlash_app;
REVOKE ALL ON SEQUENCE vidlash.lesson_jobs_queue_number_seq FROM PUBLIC, anon, authenticated, vidlash_app;
GRANT USAGE ON SEQUENCE vidlash.lesson_jobs_queue_number_seq TO vidlash_app;
DROP POLICY IF EXISTS vidlash_runtime ON vidlash.lesson_jobs;
CREATE POLICY vidlash_runtime ON vidlash.lesson_jobs FOR ALL TO vidlash_app USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS vidlash_runtime ON vidlash.lesson_starts;
CREATE POLICY vidlash_runtime ON vidlash.lesson_starts FOR ALL TO vidlash_app USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS vidlash_runtime ON vidlash.lesson_attempts;
CREATE POLICY vidlash_runtime ON vidlash.lesson_attempts FOR ALL TO vidlash_app USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS vidlash_runtime ON vidlash.lesson_cleanup;
CREATE POLICY vidlash_runtime ON vidlash.lesson_cleanup FOR ALL TO vidlash_app USING (true) WITH CHECK (true);
COMMIT;
