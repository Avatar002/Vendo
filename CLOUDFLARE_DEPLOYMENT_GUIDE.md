# Vendo Cloudflare Deployment Guide

This guide covers the Cloudflare deployment prepared in this repository. It does **not** create an account or cloud resource, deploy code, select a paid plan, migrate your existing database, or upload your local files.

## What is ready, and what is not

- **Frontend:** React 18/Vite is prepared for a Cloudflare Workers Static Assets Worker at the site root. Its Cloudflare build requires a real HTTPS API origin, and Wrangler serves SPA routes from `dist/index.html`.
- **Worker API:** `backend/worker` contains an async Hono/Workers port of the existing `/api/v1` API. It uses D1, R2, Web Crypto JWT signing and PBKDF2-HMAC-SHA256 password hashes, rate-limit bindings, and a per-user Durable Object for chat and notifications.
- **Existing backend:** `backend/src` remains the original Express/SQLite application. It has not been replaced.
- **Database schema:** the nine existing SQL migrations were copied byte-for-byte to `backend/worker/migrations` in Wrangler's four-digit naming format. They were applied successfully to a fresh **local-only** D1 database. This creates a schema and default categories; it does not copy your users, listings, messages, or images.
- **Local verification:** Worker tests, Wrangler's local D1 migration, a Wrangler dry-run build, and local API flows have been exercised. Registration, login, JWT authentication, and health requests succeeded under a local Workerd 10 ms CPU budget. Other API flows were also exercised locally, including listing CRUD, R2 image upload/read, favorites, offers/swaps, reviews, reports/moderation/admin, notifications, and cross-user WebSocket chat.
- **Deployment status:** the operator created D1 and R2 and deployed the API Worker. Its HTTPS health endpoint returned HTTP 200 with `{"status":"ok"}`. The frontend Worker still needs its Git build configuration and static assets deployment. Existing SQLite data has not been migrated.

### Cost decision before deploying

Workers Free enforces a **10 ms CPU limit** by default. Do not set `limits.cpu_ms` in this Worker config: Cloudflare rejects explicit CPU limit settings on the Free plan. New Worker accounts use salted PBKDF2-HMAC-SHA256 with 600,000 iterations through Web Crypto. Registration, login, and an authenticated request passed locally under Workerd's 10 ms CPU budget; this is not a substitute for checking CPU errors and metrics after your own Cloudflare Free deployment. Do not lower the password-hash work factor to work around a production CPU error.

This guide follows the selected **fresh-account** launch: do not import existing bcrypt user rows or account-linked rows from the local SQLite database. The original database and uploads remain untouched. Existing bcrypt accounts cannot sign in to this Worker; safely retaining them requires a separate password-reset or identity-provider migration.

Workers Free has daily request, CPU, and subrequest limits. D1 Free has daily read/write quotas and 500 MB per-database storage (5 GB across the account); exceeding daily D1 quotas stops queries until reset. R2 Standard includes 10 GB-month storage, one million Class A requests, and 10 million Class B requests monthly; egress is free, but usage above the free allowance can be billed. Durable Objects also have daily Free limits. Check current Cloudflare pricing and usage dashboards regularly; these quotas are not unlimited production capacity.

## Architecture and compatibility

| Area | Prepared Cloudflare implementation |
| --- | --- |
| Frontend | Cloudflare Workers Static Assets; React/Vite, root base path, HTTPS API origin validation, SPA route fallback |
| API | Cloudflare Worker in `backend/worker/src`; preserves the current REST paths and JSON response conventions |
| Database | D1 SQLite binding with the existing schema migrations; D1 access is asynchronous |
| Uploads | R2 object storage; JPEG/PNG/WebP signatures, 2 MiB per-image and five-images-per-listing defaults, stable `/uploads/...` URLs |
| Authentication | Bearer JWT, eight-hour expiry, HMAC-SHA256 via Web Crypto; new Worker passwords use salted PBKDF2-HMAC-SHA256 |
| Realtime | Authenticated Worker WebSocket upgrade and Durable Object coordination per user |
| HTTPS/CORS | HTTPS Workers hostnames, HTTPS enforcement, HSTS, exact configured frontend origin, and preflight responses |

The original Express application cannot run unchanged in Workers: it relies on synchronous `better-sqlite3`, Multer/local disk writes, a Node HTTP server, and an in-memory WebSocket map. The new API Worker implementation replaces those runtime-specific pieces while leaving the Express app intact. `backend/worker/wrangler.jsonc` contains the configured D1/R2 resources and the frontend Worker origin.

All current API route groups are represented: auth, profiles, categories, listing search/CRUD/images, offers and swaps, messages/reviews, favorites, notifications, reports, moderation, admin analytics/users/audit, health, and `/ws`. `README.md` has the route-by-route API reference.

## Before you start

1. Use a GitHub account that can access `Avatar002/Vendo` and a Cloudflare account.
2. Install Node.js 22 on your computer. In PowerShell, `node --version` should print `v22.x`.
3. Keep the account on Workers Free for this setup. The default `*.workers.dev` hostnames do not require buying a custom domain.
4. Do not upload `.env`, `.dev.vars`, database files, or local upload folders to GitHub. Do not paste `JWT_SECRET` or other credentials into chat.

## Part 1 — Connect the frontend static-assets Worker

The Cloudflare dashboard in this account creates Git-connected Workers. This frontend is a static-assets Worker (not Pages): its Wrangler config publishes `frontend/dist` and returns the SPA entry point for client-side routes.

1. Sign in at the [Cloudflare dashboard](https://dash.cloudflare.com/).
2. Open **Workers & Pages** → **Create application** → **From Git repository** and select `Avatar002/Vendo`.
3. Configure the Git build:

   | Workers Builds setting | Value |
   | --- | --- |
   | Project/Worker name | `vendo` |
   | Production branch | `main` |
   | Root directory / advanced Path | `frontend` |
   | Build command | `npm run build:cloudflare` |
   | Deploy command | `npx wrangler deploy` |
   | Preview builds | Disabled |

4. Add build environment variables (not secrets): `VITE_API_URL` set to the API Worker HTTPS origin and `VITE_BASE_PATH` set to `/`. The API origin must not include `/api/v1` or a trailing path.
5. The frontend Wrangler config is `frontend/wrangler.jsonc`; it points at `./dist` and enables SPA routing. The deployed address will be `https://vendo.<account-subdomain>.workers.dev`.
6. Confirm that address is available and matches `CORS_ORIGIN` in the API Worker config before publishing. The previously assumed `vendo.pages.dev` address is not the frontend URL.
7. Leave preview builds disabled until you configure isolated preview origins and data resources.

After Git integration is set up, pushes to `main` run the frontend build and deploy commands. For a custom domain, use the Worker’s **Settings** → **Domains & Routes** page and wait for HTTPS to become active before using the origin.

## Part 2 — Create D1 and R2 resources

You already created `vendo-db` and `vendo-images`. Do not create duplicates.
Verify that the existing D1 database ID and R2 bucket name match
`backend/worker/wrangler.jsonc`; the steps below are only for a resource that is
actually missing.

### Create the D1 database

1. In the Cloudflare dashboard, open **Workers & Pages** → **D1 SQL database** (or **D1**) → **Create database**.
2. Name it `vendo-db`, matching the Wrangler config, and create it.
3. Open its details page and copy the **Database ID**. It is an identifier, not a password; do not confuse it with the database name.
4. In your local repository, edit `backend/worker/wrangler.jsonc`. Replace the all-zero `d1_databases[0].database_id` value with this ID. Keep the binding name `DB`, database name `vendo-db`, and migrations directory unchanged.

### Create the R2 bucket

1. In the Cloudflare dashboard, open **R2 Object Storage** → **Create bucket**.
2. Choose a lowercase bucket name such as `vendo-images` and the Standard storage class.
3. Create the bucket. Do not enable public bucket access; the Worker serves objects through its `/uploads/...` route.
4. In `backend/worker/wrangler.jsonc`, replace `r2_buckets[0].bucket_name` with your exact bucket name. Keep the binding name `BUCKET`.

Do not create a bucket or database under a different name unless you also update the corresponding config value. Do not run any `--remote` command until you have checked that the config points to the intended account and database.

## Part 3 — Configure and migrate the Worker schema

1. In `backend/worker/wrangler.jsonc`, set `vars.CORS_ORIGIN` to the exact frontend Worker origin, for example `https://vendo.<account-subdomain>.workers.dev` (scheme and hostname only; no trailing slash, path, or API suffix).
2. Review the other runtime settings:

   | Setting | Default | Purpose |
   | --- | --- | --- |
   | `CORS_ORIGIN` | Placeholder | Exact production frontend origin |
   | `USD_TO_EGP` | `50` | Application conversion setting |
   | `MAX_IMAGE_BYTES` | `2097152` | Maximum size of one image |
   | `MAX_IMAGES` | `5` | Maximum images per listing |
   | `FORCE_HTTPS` | `true` | HTTPS redirect and HSTS |
   | `DB` | D1 binding | Database connection |
   | `BUCKET` | R2 binding | Image storage |
   | `REALTIME` | Durable Object binding | User WebSockets |
   | `API_LIMITER`, `AUTH_LIMITER` | Wrangler bindings | General and stricter auth rate limits |
   | `JWT_SECRET` | Not in config | **Secret** used to sign tokens |

3. In PowerShell, open the repository's Worker folder and install its locked dependencies:

   ```powershell
   cd backend\worker
   npm ci
   ```

4. Log Wrangler into Cloudflare. This opens Cloudflare's own authorization page; do not create or paste an API token into the repository:

   ```powershell
   npx wrangler login
   ```

5. Check the migration status of the remote D1 database:

   ```powershell
   npx wrangler d1 migrations list vendo-db --remote
   ```

   The migrations for your database were already applied. If Wrangler shows all
   migrations through `0009` applied and none pending, do not rerun them. If any
   are pending, first confirm Wrangler identifies the intended `vendo-db` using
   the configured database ID, then run `npm run db:migrate:remote`. This creates
   schema and default categories; it does not import your old SQLite records.

6. Do not run `npm run deploy` until you have replaced all three placeholders: D1 ID, R2 bucket, and `CORS_ORIGIN`. The guard will stop and list remaining values if any are incomplete.

### Set up automatic Worker deployment from GitHub

Cloudflare Workers Builds deploys the frontend static-assets Worker and API Worker as separate projects. They are separate from GitHub Actions.

1. In **Workers & Pages**, choose **Create application** → **Workers** → **Connect to Git** / **Import a repository**.
2. Authorize the GitHub connection if asked, then select `Avatar002/Vendo` and production branch `main`.
3. Configure the monorepo settings:

   | Workers Builds setting | Value |
   | --- | --- |
   | Root directory | `backend/worker` |
   | Build command | Leave blank (no compile step is required) |
   | Deploy command | `npm run deploy` |
   | Production branch | `main` |
   | Preview builds | Disable until separate non-production bindings exist |

4. Select **Save and Deploy** / **Deploy**. The deploy command runs the placeholder guard and Wrangler. If it fails, read the reported missing value and fix `wrangler.jsonc`; never remove the guard to get around a resource/configuration error.
5. The Worker name comes from Wrangler (`vendo-api`). Its default HTTPS hostname is `https://vendo-api.<your-account-subdomain>.workers.dev`. Copy the actual hostname shown in Cloudflare.

`backend/worker/wrangler.jsonc` retires the previously deployed KV-backed `UserRealtime` namespace and declares a new `UserRealtimeSqlite` class using SQLite storage. This is necessary because Cloudflare does not allow changing an existing namespace's storage type in place. The approved deployment will permanently delete storage attached to the old namespace; this application stores chat history in D1, while the Durable Object holds live WebSocket connections/attachments. Workers Builds is what publishes the production Worker from `main`.

### Add the JWT secret in Cloudflare

1. Open **Workers & Pages** → `vendo-api` → **Settings** → **Variables and Secrets**.
2. Under production runtime secrets, choose **Add** → **Secret**.
3. Set the name to `JWT_SECRET`. Generate a unique random value locally, for example in PowerShell:

   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
   ```

4. Paste the generated value directly into Cloudflare's secret field and save. Do not put it in `wrangler.jsonc`, GitHub variables, a `VITE_` variable, or a committed `.env` file. Do not send it to anyone.
5. Confirm the secret is attached to the production Worker. A Worker redeploy does not need the secret in its build environment.

If the Git integration requires an initial deploy before the Worker appears in the dashboard, complete the deploy, immediately add the secret, and do not use registration/login until it is set.

## Part 4 — Point the frontend Worker at the API and deploy its assets

1. In the frontend Worker’s Git build settings, add/set these build environment variables:

   | Variable | Value |
   | --- | --- |
   | `VITE_API_URL` | API Worker HTTPS origin only, e.g. `https://vendo-api.<account-subdomain>.workers.dev` |
   | `VITE_BASE_PATH` | `/` |

   Do not add `/api/v1`, a trailing route, query string, or credentials to `VITE_API_URL`. It is public browser configuration, not a secret. These are build-time variables; do not add them as runtime Worker secrets.

2. Save and retry the frontend Worker build. It runs `npm run build:cloudflare` and then `npx wrangler deploy`; the build deliberately fails if the API URL is missing or not an HTTPS origin.
3. Wait for deployment to finish. Open the frontend Worker URL and verify it uses HTTPS.
4. Open `<Worker-origin>/api/health`; expect HTTP 200 with `{"status":"ok"}`. This checks the Worker and D1 binding, not every API flow.
5. In browser developer tools → **Network**, confirm requests go to the API Worker HTTPS hostname, with no `localhost`, mixed-content, or CORS errors. The frontend derives `wss://` for realtime from `VITE_API_URL`.

To use a custom domain, open each Worker’s **Settings** → **Domains & Routes** and follow **Add** / **Custom domain**. Wait until HTTPS is active, then update the frontend build’s `VITE_API_URL` and the API Wrangler config’s `CORS_ORIGIN` to the exact origins and redeploy both Workers. A custom domain is optional.

## Part 5 — Create your first administrator

Production demo seeding is not enabled. Register your own account through the site, then promote that account using the D1 dashboard:

1. Open **Workers & Pages** → **D1** → `vendo-db` → **Console** / **SQL Console**.
2. Run this query after replacing the email with the exact email of the account you just registered:

   ```sql
   UPDATE users SET role='admin' WHERE email='your-email@example.com';
   ```

3. Confirm the query changed exactly one row. If it changed zero rows, check the registered email; do not grant admin to an account you do not control.
4. Sign out and back in, then verify the Admin page. Role checks read the database on each API request.

## Environment variables and secrets

| Name | Where it belongs | Secret? |
| --- | --- | --- |
| `VITE_API_URL` | Frontend Worker build environment | No; included in browser code |
| `VITE_BASE_PATH` | Frontend Worker build environment | No |
| `CORS_ORIGIN` | `backend/worker/wrangler.jsonc` runtime `vars` | No |
| `USD_TO_EGP`, `MAX_IMAGE_BYTES`, `MAX_IMAGES`, `FORCE_HTTPS` | Worker runtime `vars` in Wrangler config | No |
| `JWT_SECRET` | Worker runtime secret in Cloudflare dashboard | **Yes** |
| `DB`, `BUCKET`, `REALTIME` | Wrangler D1/R2/Durable Object bindings | Resource bindings, not passwords |
| `API_LIMITER`, `AUTH_LIMITER` | Wrangler rate-limit bindings | No |
| `JWT_SECRET`, local `CORS_ORIGIN`, and local overrides | Untracked `backend/worker/.dev.vars` for local work only | JWT is secret |

For local Worker development, copy `backend/worker/.dev.vars.example` to `.dev.vars` in `backend/worker`, put a random local-only `JWT_SECRET` there, and keep it untracked. `.dev.vars` and Wrangler state are ignored by Git. Never reuse the production JWT secret locally.

The configured rate limits are 120 API requests and 10 authentication requests per minute per client IP. Cloudflare's rate-limiting bindings are location-scoped and approximate, not a globally strict account lockout mechanism.

## Existing SQLite database and image migration

No D1 production database has been migrated with your existing data. The local `backend/vendo.db`, `backend/uploads`, and environment files were not read or copied. The Wrangler migrations preserve the schema, not the contents of that database.

For the selected Free/fresh-account setup, do **not** import the existing users table, bcrypt hashes, or rows that depend on those user IDs. New users should register after deployment. The local SQLite database and uploads stay in place and are not changed.

If you later want existing accounts and their listings/offers/messages, stop and plan a separate migration. A password reset must verify control of each account (normally through a configured email provider); simply copying a bcrypt hash will not let the Worker authenticate it. Do not import account-linked rows without their matching users and an approved login-recovery plan.

1. Back up the SQLite database and upload files outside GitHub. Do not overwrite or delete the originals.
2. Confirm the Worker schema is installed on a **separate disposable D1 database** first.
3. Decide on an account recovery provider and migration process; test it with real imported bcrypt accounts on a non-production environment.
4. Transfer image objects to R2 and update/verify `listing_images.url` references. The current deployment code does not automatically transfer existing `/uploads` files.
5. Compare table counts, IDs, foreign-key relationships, categories, profile privacy, and account recovery on the disposable database.
6. Agree on a backup, downtime, and rollback/cutover plan before importing into production. Keep the current database untouched until you explicitly approve that cutover.

Do not use Hyperdrive for the existing local SQLite database. Hyperdrive connects to supported external databases; it does not make `better-sqlite3` synchronous calls compatible with Workers.

## Production verification checklist

**Already verified locally:** nine migrations match the Express migrations and apply to a fresh local D1 database; Wrangler bundles the Worker; Worker tests pass; and Workerd local registration/login succeeded under a 10 ms CPU budget. Existing-data migration and Cloudflare production behavior remain unverified.

Before calling the live site ready, test these against the actual Cloudflare services:

- [ ] Frontend and API Worker endpoints load over HTTPS.
- [ ] Refreshing `/listings`, `/offers`, `/profile`, a listing detail, and a chat route loads the SPA.
- [ ] Register, sign in/out, expired-token handling, and correct role authorization work.
- [ ] Create/edit/remove listings; test search, favorites, offers, cancellation, swap acceptance, and reviews.
- [ ] Upload valid JPEG/PNG/WebP images; reject invalid and oversized images; confirm image reads continue after redeploy.
- [ ] Two separate accounts receive real-time messages and notifications; test a stale/invalid WebSocket token.
- [ ] Reports, moderation, admin dashboards, role changes, and audit entries work for the intended roles.
- [ ] Browser tools show no `localhost`, mixed-content, failed API/WebSocket, or CORS requests.
- [ ] Production JWT secret exists only in Cloudflare runtime secrets; demo credentials are not enabled.
- [ ] D1/R2 backups, spending alerts/limits, and any needed data rollback plan are in place.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| API `npm run deploy` lists placeholders | Replace D1 ID, R2 bucket name, and HTTPS frontend Worker `CORS_ORIGIN` in `backend/worker/wrangler.jsonc`; do not remove the validation script. |
| Wrangler says a binding is missing | Check the binding names `DB`, `BUCKET`, `REALTIME`, `API_LIMITER`, and `AUTH_LIMITER` and that the D1/R2 resource names match the dashboard. |
| Deploy fails with error 100328 about CPU limits | Remove `limits.cpu_ms` from `wrangler.jsonc`; Workers Free enforces 10 ms by default and rejects explicit CPU limit settings. |
| Login/register returns 500 or Worker error 1102 | Confirm `JWT_SECRET` is set as a production secret and the new Worker version is deployed. Check Worker CPU metrics. Do not lower PBKDF2 iterations as a workaround; review the Free-plan compatibility before opening the site. |
| Browser reports CORS | Set `CORS_ORIGIN` to the exact frontend Worker HTTPS origin (no path/trailing slash), redeploy the API Worker, and set frontend build `VITE_API_URL` to the API Worker HTTPS origin. |
| Frontend build rejects its API URL | Set build `VITE_API_URL` to an HTTPS origin only. It must not include `/api/v1`, a path, query, credentials, or fragment. |
| Images do not load | Check the `BUCKET` binding and object URL at `<Worker-origin>/uploads/<key>`; local uploads are not transferred automatically. |
| WebSockets fail | Check the `REALTIME` binding and deployment's Durable Object migration. The browser origin must match `CORS_ORIGIN`; use the Worker hostname for the API URL so the app chooses `wss://`. |
| D1 migration errors | Confirm the remote database name/ID before retrying. Do not apply a schema migration to a database containing data without a backup and explicit review. |
| Login reports that a password reset is needed | The account has a legacy bcrypt hash. This Free/fresh-account deployment does not import those accounts; do not copy user rows until an account-recovery migration is designed. |
| A preview deployment reaches production data | Disable preview builds until they have separate D1/R2 resources, secret values, and frontend origin. |

## Official references

- [Cloudflare Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/)
- [Cloudflare Workers Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
- [Workers Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
- [Workers CPU limits](https://developers.cloudflare.com/workers/platform/limits/)
- [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- [D1 limits](https://developers.cloudflare.com/d1/platform/limits/)
- [D1 import/export](https://developers.cloudflare.com/d1/best-practices/import-export-data/)
- [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- [Workers WebSockets](https://developers.cloudflare.com/workers/runtime-apis/websockets/)
- [R2 pricing](https://developers.cloudflare.com/r2/pricing/)
