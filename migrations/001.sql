CREATE TABLE IF NOT EXISTS users(id uuid primary key default gen_random_uuid(),email text unique not null,password text not null,role text not null check(role in ('ADMIN','EDITOR')));
CREATE TABLE IF NOT EXISTS sessions(token text primary key,uid uuid references users on delete cascade,expires timestamptz not null);
CREATE TABLE IF NOT EXISTS limits(key text primary key,n int not null,expires timestamptz not null);
CREATE TABLE IF NOT EXISTS records(id uuid primary key default gen_random_uuid(),kind text not null,data jsonb not null,version int not null default 1,updated timestamptz default now(),slug text generated always as (case when kind in ('pages','projects') then data->>'slug' end) stored unique);
CREATE UNIQUE INDEX IF NOT EXISTS singleton ON records(kind) where kind='site_settings';
CREATE INDEX IF NOT EXISTS by_kind ON records(kind,updated);
CREATE TABLE IF NOT EXISTS page_sections(id uuid primary key references records on delete cascade,page_id uuid not null references records on delete restrict,sort_order integer not null);
CREATE INDEX IF NOT EXISTS by_page ON page_sections(page_id,sort_order);
CREATE TABLE IF NOT EXISTS project_categories(project_id uuid references records on delete cascade,category_id uuid references records on delete restrict,primary key(project_id,category_id));
CREATE TABLE IF NOT EXISTS media_usage(owner_id uuid references records on delete cascade,asset_id uuid references records on delete restrict,primary key(owner_id,asset_id));
CREATE TABLE IF NOT EXISTS redirects(slug text primary key,target uuid references records on delete cascade);
CREATE TABLE IF NOT EXISTS content_revisions(id uuid primary key default gen_random_uuid(),entity_id uuid not null,kind text not null,data jsonb not null,version int not null,created_at timestamptz default now());
CREATE TABLE IF NOT EXISTS audit_logs(id uuid primary key default gen_random_uuid(),actor text,action text,entity text,entity_id uuid,created_at timestamptz default now(),ip text);
CREATE OR REPLACE FUNCTION immutable_log() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'immutable'; END $$;
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgname='immutable_revision') THEN
CREATE TRIGGER immutable_revision BEFORE UPDATE OR DELETE ON content_revisions FOR EACH ROW EXECUTE FUNCTION immutable_log();
CREATE TRIGGER immutable_audit BEFORE UPDATE OR DELETE ON audit_logs FOR EACH ROW EXECUTE FUNCTION immutable_log(); END IF; END $$;
