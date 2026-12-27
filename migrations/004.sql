CREATE TABLE IF NOT EXISTS studio_files (key text primary key, body bytea not null);
CREATE TABLE IF NOT EXISTS studio_state (id boolean primary key default true check(id), preview_key text not null, installed_at timestamptz not null default now());
-- Only the dedicated table owner needs access. No browser database role is needed.
DO $$
DECLARE tbl text;
BEGIN
 FOREACH tbl IN ARRAY ARRAY['users','sessions','limits','admin_setup','records','page_sections','project_categories','media_usage','redirects','content_revisions','audit_logs','studio_files','studio_state','studio_migrations']
 LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',tbl);
  EXECUTE format('REVOKE ALL ON TABLE %I FROM PUBLIC',tbl);
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN
   EXECUTE format('REVOKE ALL ON TABLE %I FROM anon',tbl);
  END IF;
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
   EXECUTE format('REVOKE ALL ON TABLE %I FROM authenticated',tbl);
  END IF;
 END LOOP;
END $$;
