-- VidLash only. Apply with the VidLash migration credential.
BEGIN;
CREATE TABLE IF NOT EXISTS vidlash.social_connections (
  owner uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('instagram', 'facebook')),
  account_id text NOT NULL,
  name text NOT NULL,
  token text NOT NULL,
  expires_at timestamptz,
  PRIMARY KEY (owner, platform, account_id)
);

CREATE TABLE IF NOT EXISTS vidlash.social_publications (
  owner uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL,
  platform text NOT NULL CHECK (platform IN ('instagram', 'facebook')),
  account_id text NOT NULL,
  id uuid NOT NULL UNIQUE,
  state text NOT NULL CHECK (state IN ('preparing', 'submitted', 'published', 'failed')),
  url text,
  remote_id text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner, lesson_id, platform, account_id)
);

ALTER TABLE vidlash.social_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE vidlash.social_publications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON vidlash.social_connections, vidlash.social_publications FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON vidlash.social_connections, vidlash.social_publications TO vidlash_app;
DROP POLICY IF EXISTS vidlash_runtime ON vidlash.social_connections;
CREATE POLICY vidlash_runtime ON vidlash.social_connections FOR ALL TO vidlash_app USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS vidlash_runtime ON vidlash.social_publications;
CREATE POLICY vidlash_runtime ON vidlash.social_publications FOR ALL TO vidlash_app USING (true) WITH CHECK (true);
COMMIT;
