# Siam Samin · Portfolio Studio

The website and private dashboard run in the same Next.js app. Keep the source folder private. This ZIP needs Node.js with PostgreSQL or Docker Compose. A PHP-only plan cannot run it directly.

## New installation

1. Extract the ZIP. On a computer with Node.js 24 and Docker Compose, start Docker. Open a private terminal in the extracted folder.
2. Run **node init.mjs** once. Save the private setup key in a password manager. This command creates a hidden .env file and refuses to overwrite an existing file.
3. Run **docker compose up --build -d**. Use **docker compose logs app** to check for “Seed complete” and “Ready”.
4. Open [Portfolio Studio](http://localhost:3000/admin). Enter the one-time key, your email address and a unique 15–200 character password. Check your email spelling before clicking **Create admin account**.
5. Sign in with your email and password. Reload the dashboard and sign out to verify access. First-time registration closes permanently. There is no default password.
6. Clear SETUP_KEY_HASH in .env and run **docker compose up -d --force-recreate app**. Keep other settings unchanged. Your database keeps the account after restart.

After signing in, click **My profile** to edit your name, see the number of active sessions or sign out other devices. Changing your password signs you out everywhere. Your profile is at /admin/profile and is separate from the public portfolio.

Open [the homepage](http://localhost:3000/) and [a missing page](http://localhost:3000/this-page-does-not-exist) to check the site.

## Existing installation

Back up PostgreSQL, .env and uploaded files first. Preserve database credentials, volume names and the Compose project name. Replace application files in the same project, keep .env and run **docker compose up --build -d**. For a direct Node installation, see README.md. The migrations preserve existing accounts, content and permissions.

If an admin already exists, sign in as usual. Old salted hashes upgrade on successful login. Remove obsolete ADMIN_EMAIL and ADMIN_PASSWORD environment settings after checking sign-in. Never delete the database or volumes to reset access.

## Troubleshooting

- **Setup locked or key lost before setup** — Run **node init.mjs --key-only** privately. Copy the printed SETUP_KEY_HASH line into server configuration, replacing the old line. Restart or recreate the app. Use the separate private key in the form. This cannot reopen registration after an administrator exists.
- **Sign-in failed** — Check the email, password and authenticator code if enabled. Contact your trusted server administrator for password recovery. There is no public password reset.
- **Permission denied** — APP_URL must match the exact address in the browser, including scheme and port. Use localhost consistently. Never share setup keys, .env or passwords.
- **Live hosting** — Configure APP_URL with your real HTTPS domain before startup. Keep the database private. Restrict direct access to the app port and follow the deployment checklist in README.md. Search indexing is disabled by default for staging.

## Database

The users table stores ID, email, role, salted scrypt password hash, creation time for new accounts and last sign-in time. The admin_setup table records that registration is complete. The sessions table holds token hashes with an eight-hour expiry. The server configuration holds the setup key digest. There is no readable admin password in the database.
