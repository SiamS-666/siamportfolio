# Siam Samin · Portfolio Studio

Use the Next.js server to expose the portfolio. Keep server configuration, operational data and the private project handoff outside the public document root and version control. This codebase includes no provisioned accounts. The templates folder contains the website content.

## Hostinger

Follow the [GitHub connection guide](START-HERE.md) for automatic setup and deployments. No manual seed command is required on Hostinger. Keep the MySQL DATABASE_URL added by hPanel. The server selects mysql2 for mysql:// and retains PostgreSQL support.

## Local start

Read [START-HERE.md](START-HERE.md) first. On a fresh installation, run **node init.mjs** in a private terminal. Keep your one-time setup key. Then run **docker compose up --build -d** and open http://localhost:3000/admin. Create the admin in the browser. The seed never creates or replaces an administrator.

Without Docker, use Node 24 and pnpm 11.25.0. Configure DATABASE_URL with an actual PostgreSQL database owned by an unprivileged application role. Set APP_URL to your exact origin. Replace the sample DATABASE_URL in .env before starting. Run these commands in order.

    pnpm install --frozen-lockfile
    node --env-file=.env --import tsx seed.ts
    pnpm check
    pnpm test
    pnpm build
    pnpm start

The first request and optional seed command share migrations 001–004 for PostgreSQL or mysql-001 for MySQL and import content only into an empty installation. The test suite uses isolated PGlite databases. Never share a LOCAL_DB directory across processes. For MySQL integration tests, point MYSQL_TEST_URL to an empty disposable database named portfolio_test on 127.0.0.1. Run **node --import tsx tests/mysql.integration.ts**. The test creates data and an administrator in that disposable database.

Optional EDITOR_EMAIL and EDITOR_PASSWORD provision a limited editor at seed time. Remove both settings after creation. ADMIN_TOTP and EDITOR_TOTP accept separate Base32 authenticator seeds by role. Enrol each before enabling it. This model assumes one person per role. There is no public password reset or email verification.

## Project map

- The importer validates the initial page and section data. templates/ contains the integrated 11-page version, including the homepage navigation changes from the earlier merge. No scripts from uploads are executed by the importer.
- lib/template.ts parses trusted HTML and literal data arrays. The original templates and styles stay on disk. The database binds text nodes, links, accessible labels, image sources, options, repeated groups and selected JS collections to their original locations. Changing template node order requires a content migration. Keep the templates with their matching backup.
- lib/model.ts contains the input schemas and block registry. lib/store.ts owns transactional writes, version checks, references and history. lib/auth.ts owns guards and login. lib/media.ts owns Sharp and S3. lib/render.ts returns server-rendered documents through app/[[...path]]/route.ts. Admin is React and Tailwind in app/admin. The API is app/api/cms/[action]/route.ts.
- Original projects remain full case study pages. Projects is a separate collection for new work. Add a projects block to list published project records. Repeated items in supported original groups can be hidden, moved or duplicated. For original page chrome edit Pages → Edit → Text, links & labels. Empty global navigation retains the original menus. Custom navigation replaces menu links. Footer and social settings add links after the original footer. Use the Media library's copy ID for gallery/image fields, and copy URL for original img src fields. Replacing the file keeps its ID. Category lists take category IDs from JSON export.
- To stage changes, duplicate a page with a new slug, edit Sections, save, then choose Preview. Preview URLs expire after 15 minutes and display saved state. Publishing a duplicate makes a separate URL. Editing a published page changes public output immediately. Schedule by setting PUBLISHED and a future publishAt ISO timestamp with UTC offset. Disable or archive to withdraw. Archive a page before deleting its sections. Deletion of referenced media, categories or nonempty pages is blocked.
- The original email links remain. Send to Siam separately stores an inquiry in the database. No email delivery service is configured. Set retention and privacy rules before collecting real leads. Avoid personal data in free-text demos. Authenticated JSON exports include inquiry details and revisions. Store them encrypted offline.

## Account security

After sign-in use **My profile** at /admin/profile. The server identifies the account from its HttpOnly session cookie. Display names are private. Email and role are read-only. POST /api/cms/profile accepts actions name, revoke or password. Password changes require the current password, a different new password and the configured authenticator code. They invalidate all sessions, including the current session. Revoking other sessions keeps the current browser signed in.

## Database relationships

```mermaid
erDiagram
 users ||--o{ sessions : authenticates
 records ||--o| page_sections : section
 records ||--o{ page_sections : page
 records ||--o{ project_categories : project
 records ||--o{ project_categories : category
 records ||--o{ media_usage : owner
 records ||--o{ media_usage : asset
 records ||--o{ redirects : target
 records ||..o{ content_revisions : previous
 records ||..o{ audit_logs : actions
```

The schema uses a typed JSON or JSONB records table with kind, version, generated slug and updated time. Pages, sections, projects, categories, settings, media and inquiries are discriminated records, not independent physical tables. Foreign keys enforce relationships. The last two associations retain UUIDs after deletion. PostgreSQL triggers reject changes to existing logs and revisions. MySQL relies on the application for append-only behavior. The application DB owner is not an independent tamper-proof audit service. Sessions and rate limits are operational tables. Purge expired rows during maintenance.

## HTTP contract

All endpoints live under /api/cms/. Use the origin specified by APP_URL and X-CMS header value 1 for POST. Send application/json except multipart uploads. Same-origin only. No cross-origin credentials. Session is an 8-hour HttpOnly SameSite Strict cookie, Secure on HTTPS. The actor guard runs inside every private handler. Public admin HTML is the login shell. No sensitive data is embedded. ADMIN can manage all content. EDITOR may read non-inquiry collections, create/edit drafts and draft sections, manage categories and upload media. Editors cannot publish, restore, replace files or change settings.

- GET access returns mode (locked, setup or login) and whether the authenticator field is needed. POST setup accepts only {email,password,key}, requires same origin and X-CMS, limits setup attempts to eight per ten minutes and returns success without issuing a session. POST login is required afterwards. Content exports omit credentials.
- POST login {email,password,code?} and POST logout {} return {success}. POST inquiry {name,email,message or goal,trap:"",...string fields} returns {received}. Limits per 10 minutes are 12 login attempts, 8 inquiries per IP and 30 uploads per user. Without a trusted proxy the IP bucket is shared.
- GET overview returns {user,counts}. GET list?kind=pages&page=1&q=&filter=&parent= returns up to 50 rows with id, kind, data, version, total and uses. Parent filters section page UUID. Filter accepts status, archived or unread. GET preview?slug= returns {url}.
- POST save accepts a transaction array of 1–150 objects {kind,id?,version?,data?,remove?,restore?,copyFrom?}. Omit ID and version for creates. Send complete schema data and current version on update. Supply remove true to delete. For restore send kind and revision UUID as restore. On a new DRAFT page copyFrom clones the original sections. Returns ordered [{id,version}]. See lib/model.ts for payload types.
- POST upload uses multipart file and optional existing media id. Returns {id,version}. Limit 8 MB and 32 megapixels. GET /media/{id} returns optimized WebP. POST cleanup {} removes archived, unreferenced records. Previous objects are deliberately retained so revisions can be restored. Physical garbage collection requires a separate retention policy including revision keys.
- GET history?id= returns the latest 100 snapshots and current data, GET audit the latest 150 events. GET export returns {format:1,records,revisions}. POST import accepts that structure and merges IDs transactionally. It does not remove absent records. Do a database and object backup first. The import is intended for the same site, not untrusted files. POST request length guard is 12 MB. Back up binary objects separately.
- Errors use {error} with 400, 401, 403, 409, 413, 422 or 429. Public slug routes return 404 for unpublished records and 308 for previous published slugs. GET /sitemap.xml and /robots.txt are dynamic.

## Deployment approval checklist

- Use a private staging host with Node and MySQL or PostgreSQL or a Docker-capable VPS. PHP-only shared hosting cannot execute this app. Keep the current WordPress routes and database backed up. Compare existing slugs, redirects, canonical tags and Search Console data before any cutover.
- The connected database stores new uploads by default with DATABASE_URL. Optionally use private S3 or R2 storage with S3_BUCKET, S3_ENDPOINT, AWS_REGION, AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY. For disk-backed local installations persist storage/ outside the public web root. The app proxies media. No public bucket CORS is required.
- Put an HTTPS reverse proxy in front of loopback port 3000. Set APP_URL to the actual HTTPS origin. Enforce body limits, replace incoming X-Real-IP at the proxy and set TRUST_PROXY=1 only when direct connections are blocked. Restrict /admin and staging access. Set security headers, test inline scripts under a report-only CSP before enforcing, and audit dependencies.
- Verify credentials and MFA, test backup restoration, scheduled publishing, mobile nav, dialogs, transformed sections, real contact submissions, permissions, redirect mappings, full site crawl and structured data. Traditional interactive scripts expect some original DOM IDs. Removing or duplicating them can break widgets. Check each change in staging.
- Confirm result metrics and testimonial permissions, ROI basis, consent and analytics before launch. The speed meter and search demo are illustrative. Confirm DNS A/AAAA targets, TLS renewal, www redirects, single canonical, sitemap and robots. Only with approval set INDEXABLE=true and switch DNS. APP_URL, settings domain and imported canonical/schema URLs must agree.
- Public HTML is dynamic SSR with no-store and revalidatePath after saves. No separate ISR webhook is needed unless an external CDN caches HTML. Keep HTML caching off or add a signed purge integration first. Store nightly database backups plus object versions and template snapshots. Test restoration on staging. Roll back DNS and restore the matching database, assets and app release together.

## Implementation references

- [Password inputs](https://design-system.service.gov.uk/components/password-input/)
- [Missing pages](https://design-system.service.gov.uk/patterns/page-not-found-pages/)
- [OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [Node.js reference](https://github.com/full-stack-skills/nodejs-skills)

The implementation keeps the existing Next.js route handlers and Drizzle data layer.
