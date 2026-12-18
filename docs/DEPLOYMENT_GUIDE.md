# CareerTrack Production Deployment Guide

> **Deployment Status:** CareerTrack is **codebase-ready** for production deployment, **not yet deployed to a live cloud environment**. No hosting-specific manifest (`Dockerfile`, `render.yaml`, `vercel.json`) is committed; follow this platform-agnostic guide when provisioning your chosen hosts.

---

## 1. Runtime & Database Prerequisites

- **Node.js:** `>= 20` (CI runs and verifies on **Node.js `22`**).
- **MongoDB:** Managed or self-hosted MongoDB reachable from the backend server (`serverSelectionTimeoutMS` is configured to `10000ms` in [db.js](../server/config/db.js)).

---

## 2. Environment Variable Reference

### Backend (`server/.env`)

See [server/.env.example](../server/.env.example) for template structure. `validateEnv()` in [env.js](../server/config/env.js) blocks startup on missing or invalid production configuration:

| Variable | Required in Production | Production Validation / Purpose |
| --- | --- | --- |
| `NODE_ENV` | Yes (`production`) | Enables strict startup checks, `trust proxy = 1`, `Secure`/`SameSite=None` cookies, stricter CORS origin filtering, and hides `500` error stacks |
| `PORT` | Recommended (default `5000`) | HTTP listen port bound by `app.listen(PORT)` |
| `MONGO_URI` | **Yes** | Must begin with `mongodb://` or `mongodb+srv://` |
| `JWT_SECRET` | **Yes** | Minimum `32` characters; must not match `.env.example` placeholder (`replace_with_a_long_random_secret`) |
| `CLIENT_URL` | **Yes** | Comma-separated trusted `http(s)` frontend origins (no wildcards `*`, no embedded credentials); enforced by both CORS and CSRF `Origin` checks |
| `CRON_SECRET` | Optional | Enables `POST /api/admin/reset-demo` and `POST /api/admin/refresh-jobs` (`x-cron-secret`). Omit or leave empty to keep admin cron routes disabled (`403`). If set in production, must be `>= 32` characters and not the example placeholder |
| `ADZUNA_APP_ID`, `ADZUNA_APP_KEY` | Optional | Enables Adzuna India live job fetching alongside Greenhouse and Lever providers |
| `EMAIL_*` | Optional | Reserved placeholder fields in `server/.env.example` (currently unused by application mailers) |

Generate cryptographic random secrets (`JWT_SECRET` and `CRON_SECRET`) locally with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Frontend (`client/.env`)

See [client/.env.example](../client/.env.example):

| Variable | Build-Time Purpose |
| --- | --- |
| `VITE_API_URL` | Base URL for Axios requests ([axios.js](../client/src/api/axios.js)); defaults to `/api` when the frontend and API share a reverse-proxied origin. **Never store secrets in `VITE_*` variables.** |

---

## 3. HTTPS, Cookies & CORS Hosting Considerations

Browser sessions rely exclusively on **`httpOnly` JWT cookies** (`token`) with **`withCredentials: true`** and strict **CSRF `Origin` checks**:

1. **HTTPS Everywhere:** Production cookies set `secure: true` and `sameSite: 'none'`. Both frontend and backend endpoints must be served over HTTPS.
2. **Origin Matching:** Every browser origin hosting the React app must appear verbatim in `CLIENT_URL` (e.g., `https://app.example.com`).
3. **Cross-Site vs Same-Site Deployment:** Hosting frontend and API on separate apex domains (e.g., `*.vercel.app` calling `*.onrender.com`) triggers third-party cookie blocking in strict privacy browsers (`SameSite=None` partitioned/blocked). Prefer either:
   - Custom domain subdomains sharing the same apex site (e.g., `app.example.com` and `api.example.com`), or
   - A reverse proxy / rewrite forwarding `/api/*` under the frontend origin (allowing `VITE_API_URL=/api`).
4. **Reverse Proxy Hop Count:** `server.js` sets `app.set('trust proxy', 1)` in `production` so `express-rate-limit` inspects the real client IP cleanly behind a single reverse proxy/load balancer. Adjust if your infrastructure adds multiple proxy hops.

---

## 4. Build, Start & Fresh Database Seeding

### Build & Start Commands

```bash
# 1. Install dependencies cleanly
npm --prefix server ci --omit=dev
npm --prefix client ci

# 2. Build static frontend bundle (outputs to client/dist/)
npm --prefix client run build

# 3. Start backend API server
npm --prefix server start
```

- Serve `client/dist/` as a static SPA with fallback routing to `index.html` for React Router paths (`/dashboard`, `/dsa`, `/projects`, `/applications`, `/jobs`, `/skills`, `/goals`, `/interview`, `/analytics`, `/account`).

### Fresh Database Seeding (Run Only Against a Target Fresh DB)

Catalog problems, curated jobs, goal templates, interview questions, and optional demo accounts must be seeded once in a clean database:

```bash
npm --prefix server run seed:catalog
npm --prefix server run seed:jobs
npm --prefix server run seed:goals
npm --prefix server run seed:questions

# Optional: seeds demo@careertrack.dev and analyst@careertrack.dev sample workspaces
npm --prefix server run seed
```

> Never run seed scripts or `POST /api/admin/reset-demo` blindly against an unintended live database. Demo reset endpoints are scoped exclusively to `demo@careertrack.dev` and `analyst@careertrack.dev`.

---

## 5. Health Checks & Graceful Shutdown

- **Health Endpoint:** `GET /api/health`
  - Returns **`200`** (`{ status: "ok", db: "connected" }`) when Mongoose `readyState === 1`.
  - Returns **`503`** (`{ status: "degraded", db: "disconnected" }`) if MongoDB is unavailable.
  - Returns **`503`** (`{ status: "shutting_down" }`, `Connection: close`) while draining during shutdown.
  - Excluded from `apiLimiter` and emits `Cache-Control: no-store`.
- **Graceful Shutdown ([shutdown.js](../server/utils/shutdown.js)):** On `SIGTERM` / `SIGINT`, cron tasks stop immediately, new connections receive `503`, in-flight requests drain (up to `10s`), MongoDB closes cleanly (`3s`), and a referenced `15s` hard deadline guarantees process exit.

---

## 6. Pre- & Post-Deploy Verification Checklist

- [ ] Provision MongoDB and restrict network access / DB user credentials appropriately.
- [ ] Set `NODE_ENV=production`, `MONGO_URI`, 32+ char `JWT_SECRET`, HTTPS `CLIENT_URL`, and optional `CRON_SECRET`.
- [ ] Set `VITE_API_URL` accurately before running `npm --prefix client run build`.
- [ ] Run initial catalog seed scripts (`seed:catalog`, `seed:jobs`, `seed:goals`, `seed:questions`) against the fresh database.
- [ ] Confirm `GET /api/health` returns HTTP `200` with `"status": "ok"`.
- [ ] Verify end-to-end authentication flow (`Register` / `Login` -> reload `/dashboard` -> `Logout`) over HTTPS to confirm `httpOnly` cookies and `CLIENT_URL` CORS/CSRF alignment succeed in the browser.
