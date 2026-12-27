# Siam Samin · Portfolio Studio

## Fresh Hostinger deployment from main

Use the Node.js **Web app** option for the entire website, including the dashboard. The PHP file publisher cannot run this project. The repository contains the app, all 11 starter pages, the portrait, local assets and database migrations. GitHub stores the code. The connected database stores accounts, edits, submissions and uploads.

### 1. Connect the repository

In Hostinger hPanel, choose **Websites → Add website → I need a new site → Web app → Import Git repository**. Authorize **SiamS-666/siamportfolio** and select **main**. Use siamsamin.com when available. If you start on a temporary address, use that exact origin for APP_URL until the domain change.

| Setting | Value |
| --- | --- |
| Root | Repository root (./) |
| Framework | Next.js |
| Node.js | 24 |
| Package manager | pnpm |
| Build | pnpm build |
| Start | pnpm start |

Keep the default Next.js output settings. Do not expose the repository as public files. If the dashboard asks for a deploy before you can add variables, the first deploy shows a read-only preview. Add the variables and redeploy to activate the CMS.

### 2. Connect Hostinger MySQL

In hPanel, connect a dedicated MySQL database to the web app. When Hostinger confirms **DATABASE_URL was added**, keep its value unchanged. The app detects the mysql:// connection and uses the mysql2 driver. Do not enter phpMyAdmin, a dashboard URL or a password alone. Leave AUTO_CREATE_DATABASE unset or false. Hostinger creates the database. The first request creates the tables and imports the 11 starter pages and portrait.

Use an empty database for a fresh installation. Keep that same database on subsequent deployments. Connecting a different database does not transfer existing accounts or content. The app needs InnoDB, JSON, window functions, table creation, references and read/write privileges. Test backups before making a database change.

#### Alternative for existing PostgreSQL deployments

Skip this subsection when using Hostinger MySQL.

For PostgreSQL choose one of the following options.

- **Automatic database creation** — Use a direct TLS connection to a PostgreSQL server. Set the database name in the connection URI to **siam_portfolio**. Keep any TLS query parameters. Set **AUTO_CREATE_DATABASE=true**. The role must be able to connect to the maintenance database **postgres** and have temporary **CREATEDB** permission. Use a dedicated role without superuser privileges. The app creates only **siam_portfolio**. It will refuse an existing database owned by another role.
- **Provider supplies an empty database** — Use its private TLS connection URI exactly as supplied and leave AUTO_CREATE_DATABASE unset. Use this option for providers that prohibit database creation or supply a pooled connection. Use an isolated database where the application role can create tables. The app sets up all tables and starter content automatically.

### 3. Enter private environment variables in hPanel

If Hostinger connected MySQL, keep its DATABASE_URL in place and enter the remaining values directly in hPanel. Keep the private SETUP_KEY in a password manager. Leave SETUP_KEY_HASH unset when using SETUP_KEY. POSTGRES_PASSWORD is only for local Docker. The [optional template](deploy/siamsamin.env) leaves all private fields blank. Never commit a populated copy.

For future code updates, keep the private values in the same Hostinger app. GitHub pushes update code. They do not sync this template into hPanel. Change environment settings in hPanel and redeploy when needed.

| Variable | Value |
| --- | --- |
| APP_URL | https://siamsamin.com or the exact temporary HTTPS origin without a trailing slash |
| DATABASE_URL | Keep the value Hostinger supplied for MySQL, or the private PostgreSQL URI for a PostgreSQL deployment |
| SETUP_KEY | A new 48-character random alphanumeric string from a password manager |
| AUTO_CREATE_DATABASE | false for MySQL. Use true only for automatic PostgreSQL database creation |

Keep these out of GitHub, client-side variables, screenshots and chat. Enable database backups.

### 4. Finish first sign-in

1. Deploy and open **/admin**. The first request runs setup. Enter the private key, your email and a separate unique password of 15–200 characters. Sign in and check **My profile**.
2. Remove SETUP_KEY and AUTO_CREATE_DATABASE from hPanel. Keep APP_URL and DATABASE_URL. Revoke temporary CREATEDB permission if used. Redeploy and verify that the same login and 11 pages remain.
3. Before enabling search indexing, test the homepage, contact form, mobile navigation, missing pages, redirects, sitemap and HTTPS. When the public domain is ready, confirm APP_URL is https://siamsamin.com and set **INDEXABLE=true** on the live app. Redeploy.

If you lose the setup key before registration, replace it in hPanel and redeploy. Replacing the key cannot reopen registration after an admin exists.

## Future updates

Push code to main once it is connected to the Web app. Hostinger rebuilds the app. The first request checks migrations and locks initial content setup. CMS edits, accounts and new uploads stay in your connected database. Changes to seed content do not overwrite CMS edits. Use the dashboard for copy changes. Keep the database connection unchanged. Protect the deployment branch and restrict write access because server code can access credentials.

Without DATABASE_URL the app shows a read-only portfolio preview. If a configured database fails, check the deployment logs, database permissions and TLS connection. Do not reset the database. If upgrading from disk storage, preserve existing files separately before switching hosts.

Keep backups before code changes. A code rollback does not reverse database migrations.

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
