ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name varchar(80);
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at timestamptz;
CREATE INDEX IF NOT EXISTS sessions_by_owner ON sessions(uid, expires);
