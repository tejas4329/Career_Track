# CareerTrack — Current System Architecture (`CURRENT_ARCHITECTURE.md`)

> **Scope & Evidence Basis:** All facts below are **confirmed findings** observed directly from inspecting the repository at `c:\Users\tejas\OneDrive\Documents\CareerTrack` (without modifying source code, dependencies, or database state). Items not directly executed or dependent on external runtime services are explicitly marked as **Assumptions / Unverified at Runtime**.

---

## 1. Overall Architecture Style

CareerTrack is a **monolithic three-tier MERN-stack Single-Page Application (SPA) paired with a modular REST API server**, organized as a dual-package repository:
- **`client/`** — React 19 + Vite 8 + Tailwind CSS v4 SPA (port `5173` in dev, proxying `/api` to `http://localhost:5000` via `client/vite.config.js`).
- **`server/`** — Node.js (ESM) + Express 4 + Mongoose 9 REST API server (default port `5000`), exporting `createApp()` for both HTTP execution and Jest/Supertest integration testing.
- **Root (`package.json`)** — Minimal orchestrator running `server` and `client` concurrently (`concurrently`) and forwarding `test`, `seed`, and `build` scripts.

```
Browser (React 19 + Vite SPA)
   │  HTTPS / HTTP + Axios (/api, withCredentials: true — httpOnly cookie auth)
   ▼
Express 4 API (server/server.js -> createApp())
   ├─ Security & Transport: helmet, /api Cache-Control: no-store, etag=false, 503 shutdown guard,
   │  cors(CLIENT_URL), express.json(100kb), cookieParser, mongoSanitize, endpoint rate limiters
   ├─ Auth & CSRF Middleware: protect (JWT Bearer or httpOnly cookie, tokenVersion check, strict Origin check)
   ├─ Validation Middleware: Zod validate({ body, query, params })
   ├─ Route Modules (20) ──► Controllers (17) ──► Domain Services (16) & Utils (shutdown.js, etc.)
   └─ Central Error Pipeline: notFound -> errorHandler
   │
   ├──► MongoDB via Mongoose 9 (server/config/db.js, 14 Collections)
   ├──► Scheduled Jobs (node-cron): daily readiness snapshot (00:05) + demo reset (00:00 UTC)
   └──► External Job Providers (server/services/jobProviders/): Greenhouse, Lever, optional Adzuna
```

---

## 2. Project Structure & Installed Dependencies

### Folder Layout

- **Root (`c:\Users\tejas\OneDrive\Documents\CareerTrack\`)**
  - `package.json` (`concurrently` `^10.0.6` dev dependency only)
  - `client/` — React frontend workspace
  - `server/` — Express/Mongoose backend workspace
  - `.github/workflows/ci.yml` — CI running server syntax check (`node --check server/server.js`), server unit tests (`npm --prefix server test`), Jest+Supertest integration tests (`npm --prefix server run test:integration`), client Vitest suite (`npm --prefix client test`), `profileDomain.test.js`, client `oxlint`, and client `vite build` on Node 22 with `npm ci`
- **Frontend (`client/src/`)**
  - `api/axios.js` — Shared Axios instance + `>4s` slow-request wake banner pub/sub (`subscribeServerWaking`)
  - `config/domains.js` — Frontend domain definitions (`mern`, `data_analyst`), `DOMAIN_OPTIONS`, `getDomain`
  - `context/` — `AuthContext.jsx`, `ThemeContext.jsx`, `ToastContext.jsx` (+ `2` Vitest context test files: `AuthContext.test.jsx`, `ToastContext.test.jsx`)
  - `pages/` — `Dashboard.jsx`, `DSA.jsx`, `Projects.jsx`, `Applications.jsx`, `Jobs.jsx`, `Skills.jsx`, `Goals.jsx`, `InterviewPrep.jsx`, `Analytics.jsx`, `Account.jsx`, `Login.jsx`, `Register.jsx`, `NotFound.jsx` (+ `9` Vitest page test files: `Account.test.jsx`, `Analytics.test.jsx`, `Applications.test.jsx`, `Dashboard.test.jsx`, `DSA.test.jsx`, `Goals.test.jsx`, `Jobs.test.jsx`, `Projects.test.jsx`, `Skills.test.jsx`)
  - `pages/landing/` — Lazy-loaded landing page (`LandingPage.jsx`) and 9 section components (`LandingNavbar`, `HeroSection`, `FeaturesSection`, `HowItWorksSection`, `TracksSection`, `ScreenshotsSection`, `FaqSection`, `CtaBanner`, `LandingFooter`)
  - `components/` — Layout & shell (`AppLayout.jsx`, `Sidebar.jsx`, `TopHeader.jsx`, `CommandPalette.jsx`, `ProtectedRoute.jsx`, `LoadingSpinner.jsx`, unused legacy `Navbar.jsx`), `common/` (`ConfirmDialog`, `EmptyState`, `ErrorBoundary`, `NetworkErrorState`, `PageHeader`, `ServerWakeBanner`, `Skeleton`, `StatCard`, `StatusBadge`), `interview/` (`MockTestRunner`, `MockResultsView`)
  - `test/` — `setup.js` (Vitest + `@testing-library/jest-dom` setup)
  - `utils/` — `chartPalette.js`, `profileDomain.js`, `profileDomain.test.js`
- **Backend (`server/`)**
  - `server.js` — App factory (`createApp()`), middleware stack, route mounting, graceful shutdown & signal handlers
  - `config/` — `db.js`, `env.js`, `limits.js`, `domains.js`, `skillAliases.js`, `roleRequirements.js`, `jobSources.js`
  - `middleware/` — `authMiddleware.js`, `rateLimiters.js`, `validate.js`, `errorMiddleware.js`
  - `validators/` — `schemas.js` (Zod validation schemas)
  - `models/` — 14 Mongoose schemas
  - `routes/` — 20 Express router files
  - `controllers/` — 17 controller modules
  - `services/` — 13 domain services + 3 job provider adapters (`jobProviders/greenhouse.js`, `lever.js`, `adzuna.js`) + 19 unit test files (`*.test.js`)
  - `utils/` — `asyncHandler.js`, `createActivity.js`, `generateToken.js`, `shutdown.js`
  - `data/` — Static JSON seeds (`catalog.json`, `catalogJobs.json`, `goals/*.json`, `questions/*.json`)
  - `scripts/` — CLI seed/migration/debug scripts (`seedCatalog.js`, `seedJobs.js`, `seedGoals.js`, `seedQuestions.js`, `migrateCatalogLinks.js`, `debugJobs.js`)
  - `tests/` — Jest + Supertest + `mongodb-memory-server` integration suite (`tests/integration/api.integration.test.js`, `tests/jest.env.js`)

### Installed Technologies & Direct Dependencies

| Workspace | Production Dependencies | Dev Dependencies |
| --- | --- | --- |
| **Root** | *(none)* | `concurrently` `^10.0.6` |
| **Client (`client/package.json`)** | `react` `^19.2.8`, `react-dom` `^19.2.8`, `react-router-dom` `^7.18.4`, `axios` `^1.20.0`, `lucide-react` `^1.53.0`, `recharts` `^3.10.1`, `tailwindcss` `^4.3.3`, `@tailwindcss/vite` `^4.3.3` | `@testing-library/jest-dom` `^8.0.0`, `@testing-library/react` `^16.3.3`, `@types/react` `^19.2.18`, `@types/react-dom` `^19.2.7`, `@vitejs/plugin-react` `^6.1.1`, `jsdom` `^29.1.1`, `oxlint` `^1.81.0`, `vite` `^8.3.0`, `vitest` `^5.1.2` |
| **Server (`server/package.json`)** | `express` `^4.21.2`, `mongoose` `^9.13.6`, `jsonwebtoken` `^9.0.2`, `bcryptjs` `^2.4.3`, `zod` `^4.6.7`, `helmet` `^8.3.0`, `cors` `^2.8.5`, `cookie-parser` `^1.4.7`, `express-mongo-sanitize` `^2.2.0`, `express-rate-limit` `^8.7.5`, `dotenv` `^16.4.7`, `node-cron` `^4.6.0` | `nodemon` `^3.1.9`, `jest` `^30.5.2`, `supertest` `^7.3.2`, `mongodb-memory-server` `^12.0.0` |

---

## 3. Frontend Architecture

### Routing & Navigation (`client/src/App.jsx`)
- Wrapped in app-level `<ErrorBoundary scope="app">`, `<ThemeProvider>`, `<AuthProvider>`, `<ToastProvider>`, and `<Router>`. Each route is further wrapped in `<PageBoundary>` (`ErrorBoundary` keyed by `pathname`).
- **Public / Entry Routes:**
  - `/` (`HomeRedirect`) — Waits for auth check (`loading`), redirects authenticated users to `/dashboard`, or lazy-loads `LandingPage` (`React.lazy` + `Suspense`) so logged-in users do not download landing code.
  - `/login`, `/register`, `*` (`NotFound`).
- **Protected Routes (`ProtectedRoute` -> `AppLayout`):**
  - `ProtectedRoute` blocks rendering until `AuthContext.loading` finishes, redirecting unauthenticated users to `/login`.
  - `AppLayout` renders desktop collapsible `Sidebar`, mobile `TopHeader` + slide-over drawer, `CommandPalette` (`Ctrl/Cmd + K`), and `<Outlet />` for `/dashboard`, `/dsa`, `/projects`, `/applications`, `/jobs`, `/skills`, `/goals`, `/interview`, `/analytics`, `/account`, plus legacy `<Navigate>` redirects `/profile` -> `/account?tab=profile` and `/settings` -> `/account?tab=security`.

### State Management & API Communication
- **Global Client Contexts:**
  - `AuthContext` (`user`, `loading`, `error`, `login`, `register`, `logout`, `checkAuthStatus`, `refreshUser`, `updateUser`) acts as the **single source of truth** for the logged-in user and domain (`user.domain`). Note: `refreshUser()` uses silent revalidation (`loading` stays `false`) so `ProtectedRoute` does not unmount `AppLayout`.
  - `ThemeContext` (`theme`: `light | dark | system`, `resolvedTheme`: `light | dark`) persisted in `localStorage` (`careertrack_theme`) and applied via `.dark` class on `<html>`.
  - `ToastContext` exposes `{ success, error, info }`, consumed consistently across all pages and components (`useToast()`).
- **Server-Data State:** `@tanstack/react-query` is **not** installed or used. Each feature page manages server state locally with `useState`/`useEffect` and calls the shared `API` Axios instance (`client/src/api/axios.js`), which uses `httpOnly` cookie authentication via `withCredentials: true` (no `localStorage` JWT token), enforces a `25000ms` timeout, emits `isServerWaking` notifications after `4000ms` (`ServerWakeBanner`), and marks network failures (`error.isNetworkError = true`).
- **Domain Reactivity:** `Sidebar`, `TopHeader`, `CommandPalette`, and `Account` read `user.domain` from `useAuth()`. Feature pages (`Dashboard`, `Analytics`, `Skills`, `Goals`, `Jobs`, `InterviewPrep`, `DSA`) watch `user?.domain` (or derived domain keys) in `useEffect` dependency arrays so domain switches trigger fresh data loads.

---

## 4. Backend Request–Response Flow & Security Layers

1. **Startup Validation (`server/config/env.js`):** Before serving, `validateEnv()` fails fast if `MONGO_URI`, `JWT_SECRET`, or `CLIENT_URL` is missing. In `production`, it also requires valid `mongodb://`/`mongodb+srv://` URI scheme, `JWT_SECRET.length >= 32` (not the `.env.example` placeholder), and valid `http(s)` origins in `CLIENT_URL` (no wildcards). `CRON_SECRET` is optional (leaving it unset disables external `/api/admin/*` webhooks with `403`); when configured in `production`, it must contain at least `32` characters and not use the example placeholder (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
2. **Global Express Stack (`server/server.js`):**
   - `app.set('etag', false)` and `app.set('trust proxy', 1)` in `production`.
   - `helmet()` security headers, `/api` `Cache-Control: no-store` middleware, and `503` + `Connection: close` shutdown request guard (`isShuttingDown`).
   - Strict `cors({ origin, credentials: true })` allowing `CLIENT_URL` origins (plus `http://localhost:5173` outside production, and no-origin server/CLI calls).
   - `express.json({ limit: '100kb' })`, `express.urlencoded({ extended: true, limit: '100kb' })`, `cookieParser()`, `mongoSanitize()`.
   - Endpoint-specific rate limiters (`express-rate-limit`, skipped in `NODE_ENV === 'test'` unless `ENABLE_RATE_LIMIT_TESTS=true`): auth (`25/15m`), general `/api` (`400/15m`, skipping `/api/health`), settings/email (`20/15m`), password change (`10/15m`), account delete (`5/1h`), demo reset (`10/15m`), shared job reporting (`15/15m`), admin webhooks (`15/15m`).
3. **Authentication & CSRF (`server/middleware/authMiddleware.js`):** `protect` prefers `Authorization: Bearer <token>` and falls back to `req.cookies.token`, enforces strict `CLIENT_URL` `Origin` validation on unsafe cookie-authenticated requests (`403`), verifies JWT signature and `user.tokenVersion` (`401` when revoked), and loads `User.findById(decoded.id).select('-password')`.
4. **Validation (`server/middleware/validate.js`):** Routes pass Zod schemas (`server/validators/schemas.js`) for `body`, `query`, and `params` (including `reportBrokenJobBodySchema` on `/api/jobs/catalog/:id/report-broken` and `adminRefreshJobsQuerySchema` on `/api/admin/refresh-jobs`). Failures return `400` with `{ success: false, message, errors: [{ field, message }] }`.
5. **Authorization / Data Ownership & Concurrency Guards:** Every user-owned model stores `userId` (`ref: 'User'`), and controllers scope queries (`{ _id, userId: req.user._id }` or `{ userId: req.user._id }`). Resource creation checks per-user quotas (`server/config/limits.js`), Weekly Goals batch acceptance (`goalPlanService.js`) enforces the `100`-goal ceiling inside `withUserGoalLock` paired with `E11000` recovery, email/password updates require `currentPassword` and increment `tokenVersion`, shared catalog job reporting deduplicates atomically per user (`reportedBy`) with a `3`-user threshold for global `isBroken: true` and a `100`-report cap, demo accounts are blocked from email/password/delete changes (`403`), and `/api/admin/*` validates `x-cron-secret` via SHA-256 + `crypto.timingSafeEqual`.
6. **Error Pipeline & Graceful Shutdown (`server/middleware/errorMiddleware.js`, `server/utils/shutdown.js`):** Unmatched routes hit `notFound` (`404`). `errorHandler` normalizes `entity.too.large` (`413`), JSON `SyntaxError` (`400`), Mongoose `CastError` (`400`), Mongoose `ValidationError` (`400`), Mongo `11000` duplicate key (`409`), and JWT errors (`401`), hiding 500 details and stack traces outside `development`. Outside `NODE_ENV=test`, `server/utils/shutdown.js` registers idempotent `SIGTERM`, `SIGINT`, `unhandledRejection` (`exit 1`), and `uncaughtException` (`exit 1` with escalation) handlers before `connectDB()`, stopping cron tasks, draining HTTP (`10s` graceful / `2s` fatal), closing MongoDB (`3s` graceful / `1.5s` fatal), and enforcing a referenced hard deadline (`15s` / `4s`).

---

## 5. Core Domain & Calculation Data Flows

### Dashboard Aggregation Flow (`GET /api/dashboard`)
1. Fetches 7 user-scoped collections in parallel via `Promise.all`: `User`, `DSAProblem`, `Project`, `Application`, `WeeklyGoal`, `TestAttempt`, `QuestionProgress`.
2. Fetches domain context in parallel: `getCatalogReadinessContext(domainKey)` (`CatalogProblem`) and `fetchUserInterviewSummary(userId, domainKey)`.
3. Computes dynamic progress for every auto-tracked `WeeklyGoal` on read (`calculateGoalProgress`), upserting `completedAt` and logging `Activity` once when target is met.
4. Computes domain readiness (`calculateReadiness`), upserts today's `ScoreSnapshot` (`takeSnapshotForUser`), reads last 8 snapshots (`getScoreHistory`, `calculateWeeklyChange`), generates up to 4 prioritized action suggestions (`generateSuggestions`), extracts upcoming interview rounds (`status` `upcoming`/`scheduled` and `date >= today`), and summarizes DSA/Project/Application counts.

### Readiness Calculation Logic (`server/services/readinessCalculator.js`)
- **Explicit Domain Path (`mern` | `data_analyst`):**
  - **Practice (`30%` MERN / `25%` Data Analyst):** If active catalog sheet exists (`core75` 75 problems or `sql30` 30 problems), `min(100, round((solvedCatalogCount + customSolvedCount) / totalCatalog * 100))`; otherwise falls back to `totalSolved / user.targets.dsaProblems`.
  - **Core & Domain Skills (`25%` MERN / `30%` Data Analyst):** Weighted average of `calculateSkillLevels()` scores across `domain.skills` (`1.0` weight for `core: true`, `0.25` for optional). Skill levels combine project tech evidence (direct + implied via `IMPLIED_SKILLS`, max 40), practice/topic evidence (max 30), certifications (max 20), and self-ratings (`10/20/30`).
  - **Projects (`35%` both domains):** `min(100, round(completed * 35 + inProgress * 20 + withRepoOrLiveLink * 10))`.
  - **Applications (`10%` both domains):** `min(100, round(totalApps * 10 + oaCount * 15 + (interview + selected) * 25))`.
  - Overall score is `0` if `hasSufficientData` is false; otherwise `min(100, round(weightedSum / totalWeight))`.
- **Legacy Path:** Retained in `readinessCalculator.js` for users without an explicit domain (`ROLE_REQUIREMENTS`).

### Important Cross-Module Dependencies
- Switching domain (`PATCH /api/me` or `PUT /api/profile`) calls `seedMissingDomainSkills()`, recalculates readiness, upserts today's `ScoreSnapshot`, logs `Activity`, and immediately affects `Dashboard`, `Skills`, `DSA` (catalog sheet switch `core75` ↔ `sql30`), `Goals` (plan generation & template filtering), `Jobs` (domain matching & live cache), and `InterviewPrep` (question bank & mock tests).
- Saving jobs (`Jobs` -> `Applications`), solving catalog problems (`Catalog` -> `DSAProblem`), completing quizzes/mocks (`InterviewPrep` -> `TestAttempt` + `QuestionProgress`), and scheduling rounds (`Applications`) automatically feed into `WeeklyGoal` auto-progress (`calculateGoalProgress`) and `Activity`.
- `Applications` links directly into `InterviewPrep`: upcoming `Technical` or `OA` rounds expose "Prep for this round" (`POST /api/mocks` with `preset: 'round_prep'`).

---

## 6. Assumptions & Unverified Runtime Observations
- **Live MongoDB & External APIs (Unverified in Current Session):** Local MongoDB contents and live responses from external job boards (`Greenhouse` tokens `gitlab`/`stripe`, `Lever` site `spotify`, optional `Adzuna`) were not exercised in this documentation pass; database persistence & grading paths are verified only via Jest + `mongodb-memory-server` integration tests and Node unit tests.
- **Seeded Catalog vs Empty DB (Assumption):** `CatalogProblem`, `CatalogJob`, `GoalTemplate`, and `Question` collections depend on running `npm --prefix server run seed:*` scripts in any fresh MongoDB database before domain features return catalog items.
