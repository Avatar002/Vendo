# Vendo
Full Stack Multi-Vendor Marketplace

Vendo is a peer-to-peer marketplace for cash sales and equal-value swaps in EGP and USD, in the spirit of Dubizzle and OLX. Sellers post listings with photos, buyers search, save, negotiate live and make cash offers or swap proposals, and both sides rate each other after a deal. Moderators handle reports and administrators monitor the marketplace.

## Architecture

    frontend (React + Vite)  ──HTTPS──►  backend (Express)  ──►  SQLite (migrations, seeds)
            │                               │  ├── REST  /api/v1/...
            └──────── WebSocket /ws ────────┘  ├── WebSocket /ws (chat, notifications)
                                               └── /uploads (validated images)

The included Docker/Render configuration serves the API, WebSocket endpoint, uploaded images and built React app from one origin. For a separate GitHub Pages frontend and Render API, follow the split deployment guide below and configure the allowed frontend origin.

### Backend (`backend/src`)

| Folder | Responsibility |
| --- | --- |
| `config.js` | Environment-driven settings; refuses to start in production without `JWT_SECRET` |
| `db/` | Connection, numbered SQL migrations (`migrations/`), demo seeder |
| `middleware/` | Authentication and role checks, security (Helmet, CORS, rate limits, HTTPS redirect), image upload, error handling, SPA hosting |
| `routes/` | Thin HTTP handlers, one file per resource |
| `services/` | Domain logic: listings, offers and swaps, profiles and phone privacy, reviews and trust, moderation, admin analytics, audit log, images, currency, notifications |
| `realtime/` | Authenticated WebSocket server and per-user connection hub |

### Frontend (`frontend/src`)

| Folder | Responsibility |
| --- | --- |
| `pages/` | One component per route |
| `components/` | Reusable pieces: forms, fields, charts, tables, badges, pager |
| `hooks/` | Auth session, form validation, favorites, realtime connection with automatic reconnect |
| `lib/` | Validation rules, role landing pages, options, money helpers |
| `styles/` | Plain CSS split by area; high-contrast newspaper-classifieds design |

## Database

Migrations in `backend/src/db/migrations` run automatically at startup and are recorded in `schema_migrations`.

| Table | Purpose |
| --- | --- |
| `users` | Accounts, roles (`admin`, `staff`, `user`), salted bcrypt password hash in Express (new Cloudflare Worker accounts use PBKDF2), profile: `phone`, `governorate`, `city_area`, `bio`, `show_phone` (default `0`) |
| `categories` | Listing categories |
| `listings` | Listings with mode (`sell` or `swap`), price, currency, `price_egp`, featured flag, status (`active`, `sold`, `hidden`, `removed`) |
| `listing_images` | Images per listing |
| `offers` | Cash offers and swap proposals with status transitions |
| `messages` | Persisted negotiation chat per offer |
| `reviews` | One rating per participant per accepted offer |
| `favorites` | Many-to-many between users and listings |
| `notifications` | Persisted offer and message notifications |
| `reports` | Listing and user reports with resolution status |
| `audit_logs` | Role changes, listing hide, unhide, remove and delete, report resolutions |

## Profiles and phone privacy

Registration requires `name`, `email`, `password`, `phone` and `governorate`. `city_area`, `bio` and `show_phone` are optional. Phone numbers are normalized: Egyptian mobile numbers (`010`, `011`, `012`, `015`, with optional `+20` or `0020`) become `+20XXXXXXXXXX`, and other international numbers must be in `+` format.

A phone number is returned only to:
- its owner,
- anyone, when the owner has switched `show_phone` on,
- the other participant of an accepted offer between the two users.

Email addresses are never returned on public profiles. `governorate`, `city_area` and `bio` are public, so enter a neighborhood rather than a full street address. Clearing the phone number switches `show_phone` off.

## API

All endpoints are under `/api/v1` unless noted. Errors are JSON `{ "error": "message" }` with the matching HTTP status. Roles are read from the database on every request.

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /api/health` | Public | Health check |
| `POST /auth/register` | Public | Create an account with profile fields |
| `POST /auth/login` | Public | Sign in; returns a token and the full own profile |
| `GET /users/me` | Signed in | Own profile including email, phone and `show_phone` |
| `PATCH /users/me` | Signed in | Update `name`, `phone`, `governorate`, `city_area`, `bio`, `show_phone` |
| `GET /users/:id` | Public | Public profile, trust summary and reviews; phone only as described above |
| `GET /categories` | Public | Categories |
| `GET /listings` | Public | Search with `q`, `category_id`, `mode`, `governorate`, `condition`, `min_price`, `max_price`, `seller_id`, `sort`, `page`, `limit` |
| `GET /listings/mine` | Signed in | Own listings in every status except removed |
| `GET /listings/:id` | Public | Listing detail with images and seller trust |
| `POST /listings` | Signed in | Create a listing |
| `PATCH /listings/:id` | Owner | Edit an active listing |
| `DELETE /listings/:id` | Owner, staff, admin | Remove a listing (audited) |
| `POST /listings/:id/images` | Owner, staff, admin | Upload JPEG, PNG or WebP images (multipart field `images`) |
| `PATCH /listings/:id/featured` | Staff, admin | Feature or unfeature |
| `POST /listings/:id/offers` | Signed in | Cash offer or equal-value swap (within 5%) |
| `PATCH /listings/:id/offers/:offerId` | Seller or buyer | Accept or reject (seller), cancel (buyer) |
| `GET /offers` | Signed in | Own offers with counterpart contact phone when permitted |
| `GET /offers/:id/messages` | Participants | Chat history |
| `POST /offers/:id/reviews` | Participants | Review the other party after acceptance |
| `GET /favorites`, `PUT /favorites/:listingId`, `DELETE /favorites/:listingId` | Signed in | Wishlist |
| `GET /notifications`, `PATCH /notifications/read` | Signed in | Notifications |
| `POST /reports` | Signed in | Report a listing or user |
| `GET /moderation/reports` | Staff, admin | Paginated report queue |
| `PATCH /moderation/reports/:id` | Staff, admin | Resolve as `actioned` or `dismissed` |
| `PATCH /moderation/listings/:id` | Staff, admin | Set `hidden`, `active` or `removed` |
| `GET /admin/stats` | Admin | Metrics and chart series |
| `GET /admin/users` | Admin | Paginated, searchable users |
| `PATCH /admin/users/:id/role` | Admin | Change a role (audited) |
| `GET /admin/audit-logs` | Admin | Paginated audit log, filter by `action` |
| `WS /ws?token=JWT` | Signed in | Send `{"type":"message","offer_id":1,"body":"..."}`; receive `message`, `notification` and `error` events |

Rate limits apply to the whole API and more strictly to authentication.

## Local development

Requires Node.js 22.

    cd backend
    npm install
    cp .env.example .env
    npm start

    cd frontend
    npm install
    npm run dev

The API listens on port 5000 and the app on http://localhost:5173, which proxies `/api`, `/uploads` and `/ws` to the API. The development database `backend/vendo.db` is created and seeded on first start.

## Tests

    cd backend && npm test
    cd frontend && npm test
    cd backend/worker && npm test

The backend suite runs against an in-memory database and covers authentication, profiles and phone privacy, listings, offers and swaps, chat and notifications over WebSockets, uploads, reviews, moderation, admin analytics and audit logs, and deployment behavior. The frontend suite uses Vitest and Testing Library with a mocked API and WebSocket, and covers sign-up and sign-in validation, role-based landing pages, browsing and filters, favorites, offers and swaps, reviews, profile editing, chat and reconnection, moderation and the admin dashboard.

## Deployment

### Cloudflare deployment status

The React/Vite frontend is prepared as a Cloudflare Workers Static Assets app in `frontend/wrangler.jsonc`, with SPA routing and HTTPS API configuration. A separate API Worker implementation is in `backend/worker`: it ports the existing API to async D1 statements, stores uploads in R2, and coordinates authenticated WebSockets with a per-user Durable Object. The nine schema migrations are copied unchanged and tested against local D1. The original Express backend remains intact.

The `vendo-api` and `vendo` Workers are deployed. The API health endpoint returns HTTP 200, its CORS response allows the frontend origin, and the frontend root, nested SPA route, and built JavaScript asset return HTTP 200 over HTTPS. The frontend Worker is connected to GitHub Workers Builds for automatic deployments from `main`; existing SQLite users, records, and uploads have not been migrated.

The Worker uses PBKDF2-HMAC-SHA256 via Web Crypto for new accounts. Workers Free enforces its 10 ms CPU limit by default; the Worker config intentionally does not set `limits.cpu_ms`, which Cloudflare rejects on Free. Registration and login passed a local Workerd CPU-budget test. A live Cloudflare Free deployment still needs to be monitored for CPU-limit errors. This setup starts with a fresh D1 account set: do not import local bcrypt user rows or rows linked to those users. The original Express backend and its local data remain intact.

The Cloudflare demo marketplace can be populated after creating an administrator by running `npx wrangler d1 execute vendo-db --remote --file scripts/seed-demo-listings.sql` from `backend/worker`. This adds clearly labeled fictional products to D1, owned by the first admin, with existing static product images. The app displays a persistent notice that product details, prices, locations, and trade requests are fictional; the listings are shown under the admin profile. Do not run this seed on a live marketplace that must contain only real offers.

Follow [CLOUDFLARE_DEPLOYMENT_GUIDE.txt](./CLOUDFLARE_DEPLOYMENT_GUIDE.txt) for the beginner-friendly plain-text deployment checklist, or [CLOUDFLARE_DEPLOYMENT_GUIDE.md](./CLOUDFLARE_DEPLOYMENT_GUIDE.md) for the full technical guide. Cloudflare Workers Builds deploys the frontend static assets and API as separate Workers from `main`. The old GitHub Pages workflow remains manual-only.

### Docker

    docker build -t vendo .
    docker run -p 8080:8080 -v vendo-data:/data -e JWT_SECRET=choose-a-long-random-value -e SEED_DEMO_DATA=false vendo

The image builds the React app, serves it from the API process, stores the database and uploads in `/data`, runs as a non-root user and exposes `/api/health` for health checks.
Use `SEED_DEMO_DATA=true` only for a disposable local demo; it creates accounts with the public test password shown below.

### Render

`render.yaml` defines a Docker web service with a 1 GB persistent disk mounted at `/data`, automatic HTTPS, the health check at `/api/health`, a generated `JWT_SECRET`, demo seeding disabled, and deploys only after the GitHub checks pass. The configured Starter plan and persistent disk may incur charges; review Render's current pricing before creating the service.

1. Push the repository to GitHub.
2. In Render choose New, then Blueprint, and select the repository.
3. Set `CORS_ORIGIN` to the browser frontend's origin (for example `https://OWNER.github.io`), not the Pages project path.

Render terminates TLS and forwards `X-Forwarded-Proto`; with `FORCE_HTTPS=true` the app redirects plain HTTP to HTTPS (the health check is exempt), sends HSTS and a Content Security Policy that upgrades insecure requests.

### GitHub Pages frontend with Render API

The Pages workflow builds only the React frontend and publishes it over HTTPS. The existing Node API remains on Render with its persistent SQLite database and image directory. Uploaded-image URLs are resolved against the API origin; product assets use the Pages base path. Cloudflare D1, Workers and R2 are not needed for this layout.

Before starting, confirm the Render Starter service and persistent disk fit your budget. Do not create the Render service until you have checked its current price. The local `backend/vendo.db` and `backend/uploads` directory are not included in Git deployments; back up and migrate any data you intend to keep before making the service public.

#### 1. Create the Render API

1. Sign in at [dashboard.render.com](https://dashboard.render.com) and choose **New → Blueprint**.
2. Connect the GitHub repository and select the branch containing `render.yaml`.
3. When asked for `CORS_ORIGIN`, enter the frontend origin. For a project site such as `https://OWNER.github.io/REPOSITORY/`, the origin is `https://OWNER.github.io` (no path). For a custom frontend domain, use its HTTPS origin instead.
4. Review the service plan and disk cost. Continue only if you approve the charges, then create the service.
5. In the Render service page, wait for the deployment to become **Live**. Copy its HTTPS service URL; this is `VITE_API_URL`. Open `<service-url>/api/health` and expect JSON with `"status":"ok"`.

The blueprint generates `JWT_SECRET` and sets `SEED_DEMO_DATA=false`. Default marketplace categories are installed by a migration; demo accounts and listings are not created. Do not replace the generated secret or enable demo seeding for a public service. The Render API URL uses HTTPS automatically; no certificate or secret is needed for it.

#### 2. Configure GitHub Pages

1. In GitHub, open the repository and choose **Settings → Secrets and variables → Actions → Variables → New repository variable**.
2. Add `VITE_API_URL` with the Render HTTPS origin only, such as `https://vendo-example.onrender.com` (no `/api/v1` suffix, path, or trailing route).
3. For an ordinary project Pages URL, leave `VITE_BASE_PATH` unset; the build derives `/<repository-name>/`. For a custom domain or a user/organization site, add `VITE_BASE_PATH` with the value `/`.
4. Open **Settings → Pages** and set the build/deployment source to **GitHub Actions**.
5. Open **Actions → Legacy GitHub Pages deployment (manual only) → Run workflow**. This optional GitHub Pages deployment is manual; pushes to `main` do not run it. The build stops with an error if `VITE_API_URL` is missing or is not an HTTPS origin.
6. Wait for the Pages workflow to finish successfully. Open the published URL shown by the workflow and confirm the marketplace loads.

`VITE_API_URL` is a public endpoint, not a secret. Do not put `JWT_SECRET`, passwords, or other credentials in frontend variables; anything prefixed with `VITE_` is included in browser-delivered code. The workflow emits a Pages `404.html` fallback so BrowserRouter links and page refreshes continue to work on GitHub Pages.

#### 3. Set CORS and create the first administrator

1. In the Render service, open **Environment** and set `CORS_ORIGIN` to exactly the frontend origin, such as `https://OWNER.github.io` (for a custom domain, use that domain). Save the change and wait for Render to restart the service.
2. Register your own account through the published site.
3. In the Render service, open **Shell** and run `npm run promote-admin -- your-email@example.com` using the email for the account you just registered. This one-time operator command promotes that existing account; it does not create a password or expose the account to the public. Do not use the documented demo credentials.
4. Sign in and verify the **Admin** page opens. Keep the account email secure and use a strong unique password.

The WebSocket client derives its `wss://` address from `VITE_API_URL`. The API allows the configured `CORS_ORIGIN`; changing the Pages/custom domain requires updating that Render environment variable too.

#### 4. Production smoke tests

- Confirm the Pages URL and `<Render-service-url>/api/health` both open using HTTPS.
- Register a separate test account, sign in/out, refresh a nested route (for example `/listings/1`), and confirm the route still loads.
- Create a listing, upload an image, and verify it appears both in the listing and after refresh.
- Use two accounts to test an offer, live chat, and notifications.
- Sign in as the administrator and verify moderation/admin views; do not enable demo data to obtain a test administrator.
- Confirm browser developer tools show no failed API/WebSocket requests, mixed-content warnings, or CORS errors.

#### Optional custom domains

Use the GitHub repository's **Settings → Pages** custom-domain section for the frontend and follow the DNS records shown there. Add the API domain separately in Render's custom-domain settings and follow its DNS instructions. Wait for HTTPS certificates to become active, set `VITE_API_URL` to the API's HTTPS origin, set `CORS_ORIGIN` to the frontend's HTTPS origin, and set `VITE_BASE_PATH=/` before rebuilding. Cloudflare may provide DNS for these domains, but this deployment does not require Workers, D1, or R2.

### Database note

Vendo uses SQLite on a persistent disk, which is a single-instance setup: keep one instance and back up the `/data` volume. Moving to a managed PostgreSQL service would require porting the queries in `backend/src/services` and `backend/src/routes`, which are written for SQLite.

### Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | `production` requires `JWT_SECRET` |
| `PORT` | `5000` | HTTP port |
| `JWT_SECRET` | development value | Token signing secret |
| `DB_PATH` | `vendo.db` | SQLite file |
| `UPLOAD_DIR` | `uploads` | Image storage |
| `MAX_IMAGE_BYTES` | `2097152` | Largest accepted image |
| `MAX_IMAGES` | `5` | Images per listing |
| `USD_TO_EGP` | `50` | Conversion rate |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed browser origin |
| `STATIC_DIR` | empty | Built frontend to serve |
| `FORCE_HTTPS` | `false` | Redirect HTTP to HTTPS and trust one proxy |
| `SEED_DEMO_DATA` | on outside production | Create demo accounts and listings when the database is empty |
| `VITE_API_URL` | empty | Frontend build-time HTTPS origin for the API; required by the Pages workflow |
| `VITE_BASE_PATH` | derived by Vite | Frontend build-time path for Pages; set to `/` for a custom domain or user site |

`VITE_API_URL` and `VITE_BASE_PATH` are frontend build settings, not backend runtime variables. Values prefixed with `VITE_` are public in the generated JavaScript and must never contain secrets.

## Test credentials

These accounts are created only when demo seeding is enabled. All demo accounts use the password `Password123!`; never enable demo seeding on a public production service.

| Role | Email | Lands on |
| --- | --- | --- |
| Admin | admin@vendo.test | Admin dashboard and audit logs |
| Staff / Moderator | staff@vendo.test | Moderation queue |
| Standard user | user@vendo.test | Marketplace |

## Security

The Express backend salts passwords with bcrypt; the Cloudflare Worker uses salted PBKDF2-HMAC-SHA256 for new accounts. Both use signed JWTs and re-read the user's role on each request. All SQL is parameterized. Uploads are validated by file signature, stored under random names and size-limited. Helmet, strict CORS, request body limits and rate limiting are enabled, React escapes all rendered content, and sensitive actions are written to the audit log.

## Accessibility

The interface uses a skip link, labelled form controls with real-time validation messages linked through `aria-describedby`, visible focus outlines, keyboard-reachable charts and scrollable tables, live regions for notifications, and text labels alongside every status color. Text and control colors meet WCAG 2.1 AA contrast, and layouts adapt at 1440px, 768px and 375px.
