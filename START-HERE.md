# Siam Samin · Portfolio Studio

## Hostinger with GitHub

Use a **Web app** for Next.js. Keep the existing PHP deployment and live domain unchanged until you have tested the new app.

1. Create a dedicated empty PostgreSQL database with a managed provider. Enable backups. Save its private TLS connection URI in a password manager. Use an account that can create and own tables. For Supabase, use a session pooler URI if your host requires IPv4.
2. In Hostinger hPanel open **Websites → Add website → I need a new site → Web app**. Use a temporary domain. Select **Import Git repository**, authorize just **SiamS-666/siamportfolio** and select **hostinger-auto**.
3. Use the repository root, Next.js, Node.js 24 and pnpm. Keep the framework defaults with **pnpm build** and **pnpm start**. If the temporary address is assigned after deployment, deploy once without secrets to preview the site, then add the settings below and redeploy.
4. In the app's private environment variables enter the following values. Never put these in GitHub, chat, public client variables or screenshots.

| Variable | Value |
| --- | --- |
| APP_URL | Exact https address of the temporary website without a trailing slash or /admin |
| DATABASE_URL | Private PostgreSQL URI including the database name and TLS settings |
| SETUP_KEY | A new 48-character random alphanumeric string from a password manager |

5. Deploy and open **/admin** on the temporary domain. The first request creates the tables and imports the portfolio. Enter the key, email and a separate unique password of 15–200 characters. Create your account and sign in. Check **My profile** and sign out.
6. Remove only SETUP_KEY from hPanel and redeploy. Confirm that your login, 11 pages and portrait remain. If you lost the key before signup, replace it and redeploy. Replacing the key cannot reopen signup for an existing owner.

## Future updates

Push code to the branch connected to the Web app. Hostinger rebuilds the app. The first request applies pending database migrations under a lock. CMS edits, accounts and new uploads stay in PostgreSQL. Changes to seed content do not overwrite CMS edits. Use the dashboard for copy changes. Keep the database connection unchanged. Protect the deployment branch and restrict write access because server code can access credentials.

Without DATABASE_URL the app shows a read-only portfolio preview. If a configured database fails, check the deployment logs, database permissions and TLS connection. Do not reset the database. If upgrading from disk storage, preserve existing files separately before switching hosts.

Before launch, test the contact form, login and public pages. Back up the current site and database. When moving the domain in hPanel, update APP_URL to https://siamsamin.com and verify HTTPS, canonical URLs and redirects. Enable INDEXABLE=true only for the approved live site and redeploy. Keep backups before code changes. A code rollback does not reverse database migrations.

## Optional local installation

1. On a computer with Node.js 24 and Docker Compose, start Docker. Open a private terminal in the repository.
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

The users table stores ID, email, role, salted scrypt password hash, creation time for new accounts and last sign-in time. The admin_setup table records that registration is complete. The sessions table holds token hashes with an eight-hour expiry. The server accepts a private setup key or its digest during initial setup. There is no readable admin password in the database.
