# CareerTrack Security & Reliability Architecture

This document summarizes the verified security controls and reliability protections implemented across the CareerTrack backend (`server/`) and frontend (`client/`).

---

## 1. Authentication & Session Strategy

- **Cookie-Only Browser Sessions ([generateToken.js](../server/utils/generateToken.js), [authController.js](../server/controllers/authController.js), [axios.js](../client/src/api/axios.js)):**
  - Browser logins, registrations, and session rotations issue signed 7-day JWTs via an `httpOnly` cookie named `token` (`secure: true` and `sameSite: 'none'` when `NODE_ENV === 'production'`, `sameSite: 'lax'` otherwise).
  - The frontend Axios client sends `withCredentials: true` and never reads or stores `careertrack_token` in `localStorage` or `sessionStorage`.
  - `POST /api/auth/logout` clears the `token` cookie using matching `httpOnly`, `secure`, and `sameSite` flags with an expired timestamp (`new Date(0)`).
- **Token Resolution ([authMiddleware.js](../server/middleware/authMiddleware.js)):**
  - `protect` checks `Authorization: Bearer <token>` first (supporting API clients and integration harnesses), then falls back to `req.cookies.token`.
  - Passwords are excluded via `.select('-password')` when attaching `req.user`.

---

## 2. CSRF Protection

- On every cookie-authenticated request (`authSource === 'cookie'`) using an unsafe HTTP method (`POST`, `PUT`, `PATCH`, `DELETE`), `protect` enforces strict `Origin` header validation via `isTrustedOrigin()`:
  - Requests missing an `Origin` header, supplying `Origin: null`, wildcards (`*`), embedded credentials, paths/query strings, or untrusted hostnames return **HTTP `403`** (`Forbidden: missing or untrusted request origin`).
  - Allowed origins are parsed exclusively from `process.env.CLIENT_URL` (`getAllowedClientOrigins()`).
  - Safe methods (`GET`, `HEAD`, `OPTIONS`) and explicit `Authorization: Bearer` requests are preserved without breaking API clients.

---

## 3. JWT Revocation (`tokenVersion`) & Account Security

- **Immediate Global Session Revocation ([User.js](../server/models/User.js), [authMiddleware.js](../server/middleware/authMiddleware.js)):**
  - `User` defines `tokenVersion: { type: Number, default: 0 }`, embedded into every signed JWT by `generateToken()`.
  - `protect` compares `decoded.tokenVersion` against the current database `user.tokenVersion` (treating missing legacy document values as `0`) and rejects mismatched or revoked tokens with **HTTP `401`** (`Not authorized, token has been revoked`).
- **Sensitive Credential Changes:**
  - Password changes and email changes require verifying `currentPassword` against the stored bcrypt password hash, increment `user.tokenVersion`, and issue a fresh rotated cookie/JWT ([settingsController.js](../server/controllers/settingsController.js), [accountSecurity.js](../server/services/accountSecurity.js)).
  - Demo accounts (`demo@careertrack.dev`, `analyst@careertrack.dev` identified via `isDemoEmail()`) are blocked (`403`) from password edits, email updates, and account deletion while keeping dedicated role-specific demo resets (`seedUserData` vs `seedAnalystData`).

---

## 4. CORS & HTTP Security Headers

- **Helmet ([server.js](../server/server.js)):** `app.use(helmet())` sets defensive HTTP security headers across all responses.
- **CORS Allowlist:**
  - Allowed origins are built strictly from comma-separated `CLIENT_URL` entries (plus `http://localhost:5173` only outside `production`), normalized without trailing slashes.
  - Disallowed browser origins fail with **HTTP `403`** (`CORS origin not allowed`); `credentials: true` is enabled for trusted origins.
- **HTTP Response Caching & ETags:**
  - `app.set('etag', false)` disables weak ETag generation globally.
  - Early `/api` middleware sets `Cache-Control: no-store` on every `/api` response, including pre-route `400`/`413` parser errors, rate-limit `429` responses, and `404`/`500` errors.
- **Proxy Awareness:** `app.set('trust proxy', 1)` is enabled in `production` for accurate client IP detection behind a reverse proxy.

---

## 5. Rate Limiting ([rateLimiters.js](../server/middleware/rateLimiters.js), [limits.js](../server/config/limits.js))

Rate limiters use in-memory stores with standard `RateLimit-*` headers and opaque keys (`user:<userId>` when authenticated, normalized `ip:<ip>` otherwise via `ipKeyGenerator`; untrusted client headers are never used for keys):

| Limiter | Window | Max Requests | Key Scope | Applied Routes |
| --- | --- | --- | --- | --- |
| `authLimiter` | 15 min | 25 | IP | `POST /api/auth/login`, `POST /api/auth/register` |
| `apiLimiter` | 15 min | 400 | IP | `/api/*` (skips `/api/health`) |
| `settingsUpdateLimiter` | 15 min | 20 | User or IP | `PUT /api/settings`, `PUT /api/profile` (when email changes) |
| `passwordChangeLimiter` | 15 min | 10 | User or IP | `PUT /api/settings` (when `newPassword` provided) |
| `accountDeleteLimiter` | 60 min | 5 | User or IP | `DELETE /api/me` |
| `demoResetLimiter` | 15 min | 10 | User or IP | `POST /api/settings/reset-demo` |
| `jobReportLimiter` | 15 min | 15 | User or IP | `POST /api/jobs/catalog/:id/report-broken` |
| `adminLimiter` | 15 min | 15 | IP | `/api/admin/*` |

*(Rate limiters skip automatically when `NODE_ENV === 'test'` unless `ENABLE_RATE_LIMIT_TESTS === 'true'`.)*

---

## 6. Input Validation, Sanitization & Resource Quotas

- **Request Size & Operators ([server.js](../server/server.js)):** JSON and URL-encoded bodies are capped at `100kb` (`entity.too.large` -> `413`), and `express-mongo-sanitize()` strips NoSQL injection operators (`$`, `.`).
- **Zod Schema Validation ([validate.js](../server/middleware/validate.js), [schemas.js](../server/validators/schemas.js)):** Validates route `params`, `query`, and `body`, returning standardized `{ success: false, message, errors: [{ field, message }] }` (`400`).
- **Per-User Ownership & Quotas ([limits.js](../server/config/limits.js)):**
  - All user collections filter strictly by `req.user._id`.
  - Document caps enforced before writes: `500` DSA problems, `200` applications (`30` rounds/application), `100` weekly goals (including atomic batch capacity check + `withUserGoalLock` + `E11000` recovery), `100` projects, `50` certifications.
- **Shared Catalog Job Abuse Protections ([jobController.js](../server/controllers/jobController.js), [CatalogJob.js](../server/models/CatalogJob.js)):**
  - `POST /api/jobs/catalog/:id/report-broken` validates an optional strict `reason` enum (`broken_link | expired | wrong_details | other`), deduplicates atomically via `reportedBy` (`409` on repeat user report), caps stored `reportedBy` entries at `100`, promotes `isBroken: true` only when `brokenReports >= 3`, and strips `reportedBy` from API responses (exposing only boolean `hasReported`).

---

## 7. Admin Cron Endpoints ([adminRoutes.js](../server/routes/adminRoutes.js))

- `/api/admin/reset-demo` and `/api/admin/refresh-jobs` check `process.env.CRON_SECRET`:
  - Missing, empty, or whitespace-only `CRON_SECRET` disables both endpoints with **HTTP `403`**.
  - Header `x-cron-secret` is compared against `CRON_SECRET` by hashing both strings with SHA-256 and calling `crypto.timingSafeEqual()` (`401` on mismatch).
  - `/api/admin/refresh-jobs` strictly validates `?domain=` (`mern` or `data_analyst` when supplied, `400` otherwise).

---

## 8. Startup Environment Validation & Graceful Shutdown

- **Fail-Fast Startup ([env.js](../server/config/env.js)):** Rejects missing `MONGO_URI`/`JWT_SECRET`/`CLIENT_URL` on startup. In `NODE_ENV === 'production'`, additionally enforces `mongodb://`/`mongodb+srv://` scheme, `>= 32`-character non-placeholder `JWT_SECRET`, valid comma-separated `http(s)` `CLIENT_URL` origins without wildcards/credentials, and `>= 32`-character non-placeholder `CRON_SECRET` whenever configured.
- **Error Handling ([errorMiddleware.js](../server/middleware/errorMiddleware.js)):** Stack traces and internal `500` error details are suppressed outside `NODE_ENV === 'development'`.
- **Graceful Shutdown ([shutdown.js](../server/utils/shutdown.js), [server.js](../server/server.js)):** Registers idempotent handlers for `SIGTERM`, `SIGINT`, `unhandledRejection` (fatal exit `1`), and `uncaughtException` (fatal exit `1` with exit-code escalation). Stops cron tasks once, switches incoming HTTP traffic to `503` (`Connection: close`), drains active HTTP connections (`10s` graceful / `2s` fatal), closes MongoDB (`3s` graceful / `1.5s` fatal), and clears a referenced hard deadline timer (`15s` graceful / `4s` fatal).
