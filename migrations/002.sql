-- Preserve existing logins. The password column only holds a versioned, salted hash.
ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at timestamptz;
ALTER TABLE users ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at timestamptz;
COMMENT ON COLUMN users.password IS 'Salted scrypt hash. Never store a raw password here.';
CREATE TABLE IF NOT EXISTS admin_setup (
  singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
  completed_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO admin_setup(singleton)
SELECT true WHERE EXISTS (SELECT 1 FROM users WHERE role='ADMIN')
ON CONFLICT DO NOTHING;
