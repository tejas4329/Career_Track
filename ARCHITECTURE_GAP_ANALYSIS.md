# CareerTrack — Architecture Gap & Quality Analysis (`ARCHITECTURE_GAP_ANALYSIS.md`)

> **Scope & Evidence Basis:** All gaps, duplications, performance bottlenecks, test gaps, and counts below are **confirmed findings** observed directly in the current repository source files, `package.json`, `.github/workflows/ci.yml`, and local test/lint/build/audit runs (`npm test`, `npm run test:integration`, `vitest run`, `oxlint`, `vite build`, `npm audit`). Runtime query timings under production MongoDB load were **not measured**.

---

## 1. Duplicate Code & Dead / Redundant Modules

| Issue | Locations | Architectural Impact |
| --- | --- | --- |
| **Unused Legacy Component** | `client/src/components/Navbar.jsx` (310 lines) | Never imported anywhere in `client/src/` (`AppLayout` uses `Sidebar` + `TopHeader`); still links to `/profile` and `/settings` and inflates source maintenance. |
| **Duplicated Domain Config** | `server/config/domains.js` vs `client/src/config/domains.js` | Same domain weights, skills, topics, and catalog sheet keys maintained in two files (can drift; e.g., `client` includes `types` on `practice` while `server` includes `suggestionRules`). |
| **Repeated Domain Fallback Expression** | 10+ files (`profileController`, `dashboardController`, `goalController`, `jobController`, `catalogController`, `skillController`, `readinessController`, `settingsController`, `snapshotService`, `suggestionEngine`, `Sidebar`, `Account`, `Dashboard`) | `user.domain \|\| (user.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern')` repeated inline instead of centralized in a shared resolver. |
| **Dual Readiness & Skill Engines** | `readinessCalculator.js` & `skillCalculator.js` + `roleRequirements.js` | Both files retain full legacy `ROLE_REQUIREMENTS` / `Backend Developer` branches alongside the domain-driven engine. |
| **Repeated Auth Controller Pattern** | `15` controllers use manual `try { ... } catch (error) { next(error); }` while `meController.js` and `authController.getMe` use `asyncHandler` | Inconsistent error forwarding style; higher boilerplate per endpoint. |
| **Overlapping Profile & Settings Endpoints** | `PATCH /api/me`, `GET/PUT /api/profile`, `GET/PUT /api/settings` | Three overlapping surfaces for user profile fields; `PUT /api/settings` does not return `domain` or trigger `seedMissingDomainSkills` / snapshot recalculation. |

---

## 2. Separation of Responsibilities & Coupling Gaps

1. **Controllers Orchestrating Heavy Domain & DB Logic:** `dashboardController.js` (`192` lines), `goalController.js` (`594` lines), and `interviewController.js` (`366` lines) embed business branching, filtering, aggregation, and multi-collection queries directly inside Express controllers rather than thin HTTP adapters.
2. **Write Side Effects During `GET` Requests:**
   - `GET /api/goals` (`goalController.js:65, 78, 88`) mutates `WeeklyGoal` status/completedAt and writes `Activity` records inside a read loop.
   - `GET /api/dashboard` (`dashboardController.js:80`) and `GET /api/readiness` (`readinessController.js:32`) upsert `ScoreSnapshot` documents during `GET`.
   - `GET /api/jobs/live` (`jobController.js:200`) fetches external HTTP job boards synchronously during a user `GET` request when cache is >6h stale.
3. **Stale Link & Domain Copy in `staleDetector.js`:** Emits legacy `/profile` action URL and hardcodes `"DSA Practice"` regardless of user domain (`data_analyst`).
4. **Partial Domain Alignment (`java_backend`):** `server/data/goals/java_backend.json` and Zod `goalTemplatesQuerySchema` include `java_backend`, but `DOMAINS` (`server/config/domains.js`, `client/src/config/domains.js`) only supports `mern` and `data_analyst`.

---

## 3. Security Audit Findings

### 3.1 Package Vulnerabilities (`npm audit`, Current State)
- **`client/` (full & production-only):** **0 vulnerabilities** (`vite`, `react-router-dom`, `follow-redirects` updated to patched compatible versions).
- **`server/` production-only (`--omit=dev`):** **0 vulnerabilities** (`body-parser`, `qs`, `semver`, `mongoose` `^9.13.6`, `mongodb` `7.x` driver resolved cleanly).
- **`server/` full (`npm audit`):** **19 moderate** development-only findings (`glob` and `minimatch` via `jest@30.5.2` and `nodemon@3.1.14`, monitor-only until upstream adopts `glob >=14.0.6` / `minimatch >=11.0.8`; zero production impact).

### 3.2 Application Security & Integrity Risks
- **Resolved Controls:** Browser `httpOnly`-cookie authentication (zero `localStorage` JWT storage), strict `CLIENT_URL` `Origin` CSRF validation on cookie mutations, `tokenVersion` revocation on password/email change, current-password confirmation on email change, endpoint-specific rate limits (`jobReportLimiter`, `settingsUpdateLimiter`, `passwordChangeLimiter`, `accountDeleteLimiter`, `demoResetLimiter`, `adminLimiter`), `Cache-Control: no-store` + `etag: false`, SHA-256 `timingSafeEqual` + production strength check for `CRON_SECRET` and `JWT_SECRET`, fatal `unhandledRejection` / `uncaughtException` graceful shutdown (`server/utils/shutdown.js`), and atomic per-user deduplication + threshold promotion on shared catalog job reporting.
- **Unchanged Edge Notes:**
  - `escapeRegex` properly sanitizes `$regex` inputs in `dsaController`, `projectController`, `applicationController`, avoiding ReDoS.
  - **Cross-Process / Multi-Instance Goal Cap & Null-Template Concurrency (`goalPlanService.js`):** `withUserGoalLock` serializes `acceptWeeklyPlanForUser` per user within a single Node.js process, and MongoDB's partial unique index handles concurrent identical `templateKey` inserts. Across horizontally scaled multi-instance deployments, strict cross-process atomicity near the `100`-goal cap would require replica-set transactions or a distributed lock.

---

## 4. Performance & Scalability Concerns

1. **No Server-Side Pagination on User Lists:** `GET /api/dsa`, `GET /api/projects`, `GET /api/applications`, and `GET /api/goals` return entire collections per user, bounded by `USER_RESOURCE_LIMITS` (`500` problems, `200` apps, `100` goals, `100` projects).
2. **Missing `.lean()` on Remaining Read Endpoints:** `analyticsController.js` and `skillController.js` read-only queries now use `.lean()` (`-password`), while `dashboardController.js` (`DSAProblem`, `Project`, `Application`, `WeeklyGoal`), `dsaController.js`, `projectController.js`, `applicationController.js`, and `readinessController.js` still hydrate Mongoose documents. *(Compound `{ userId: 1, createdAt: -1 }` indexes were added to `Activity`, `Application`, `DSAProblem`, and `Project`, and `interviewController.submitQuiz` now batches `QuestionProgress` reads and saves in parallel.)*
3. **No Compression Middleware or In-Memory Catalog Cache:** Express responses do not use `compression()`, and static catalog queries (`CatalogProblem`, `GoalTemplate`) hit MongoDB per request rather than caching in memory. *(All `/api` responses intentionally enforce `Cache-Control: no-store` and `etag: false` for data privacy.)*
4. **No Client Query Cache or Code Splitting Beyond Landing:**
   - Zero `@tanstack/react-query` caching: navigating between `Dashboard`, `Analytics`, `Skills`, `DSA`, and `Goals` re-fetches all APIs on every route mount.
   - `client` bundle emits one large main JS chunk (`index-*.js`: **`1,125.07 kB` raw / `295.92 kB` gzip**, exceeding Vite's `500 kB` chunk warning because Recharts, Lucide, and all 12 authenticated pages are eagerly bundled together instead of `React.lazy` per route).
6. **Cron Scalability (`snapshotService.js:142`):** `snapshotAllUsers` loads all `User` IDs and runs `takeSnapshotForUser` sequentially one user at a time (`O(N)` sequential DB queries per user), which will not scale to thousands of users within a single cron window.

---

## 5. Error Handling & Testing Gaps

### Error Handling Gaps
- **Client UI:** `Dashboard.jsx` and `Analytics.jsx` render custom inline error cards instead of reusing the standardized `NetworkErrorState` component (`Account`, `Projects`, `Applications`, `Skills`, `Goals` use `NetworkErrorState` or partial fallbacks).
- **Search Debouncing:** Search inputs in `DSA.jsx`, `Applications.jsx`, `Projects.jsx` trigger `API.get` on every keystroke (`useEffect` on `search`) without a 300ms debounce, generating redundant in-flight requests and race conditions on rapid typing.
- **Linter Debt:** `npm --prefix client run lint` (`oxlint`) passes with `0` errors but reports **`51` warnings** across client files (unused imports, `set-state-in-effect`, `exhaustive-deps`, `Date` purity).

### Test Coverage & CI Gaps
- **Server Tests (`19` unit files / `99` passing unit tests + `1` integration file / `32` passing integration tests):**
  - Now covers `GET /api/analytics` & conversion formulas, `POST /api/settings/reset-demo` (both demo accounts), `/api/admin/*` (`CRON_SECRET` timing-safe/length validation & `?domain=` validation), `PUT /api/dsa/:id`, `Project.checklist`, Weekly Goals batch capacity/concurrency, CSRF Origin & cookie-only auth, `tokenVersion` session revocation, email-change `currentPassword` verification, endpoint rate limiters (`429`), Mongoose 9 hooks/options, `Cache-Control: no-store` / ETag removal, graceful shutdown guard (`503`), production `env.js` URL/placeholder checks, and shared catalog job reporting abuse protections.
  - **Remaining backend test gaps:** CORS rejection (`403`), dedicated `staleDetector.js` unit tests, certification CRUD integration tests, and `POST /api/goals` / `POST /api/goals/:id/repeat` quota integration checks.
- **Client Tests (`12` test files / `150` passing tests):**
  - Vitest + React Testing Library (`npm --prefix client test` -> **`146/146` passed** across `11` component/context suites: `ToastContext`, `AuthContext`, `Projects`, `Applications`, `Skills`, `Dashboard`, `DSA`, `Goals`, `Analytics`, `Account`, `Jobs`), plus `node --test client/src/utils/profileDomain.test.js` (`4/4` passed).
  - **Remaining client test gaps:** `InterviewPrep.jsx`, `Login.jsx`, `Register.jsx`, and `pages/landing/*` still have no component tests, and **GitHub Actions CI (`.github/workflows/ci.yml`) currently runs `oxlint` and `vite build` on `client/` and `npm test` on `server/`, but omits `npm --prefix client test` and `npm --prefix server run test:integration`**.

---

## 6. Prioritized Recommendations (For Future Work)

1. **Immediate (P0):** Add `npm --prefix client test` and `node --test client/src/utils/profileDomain.test.js` to `.github/workflows/ci.yml` so the 150 frontend tests run automatically on every push/PR; add component tests for `InterviewPrep.jsx`, `Login.jsx`, and `Register.jsx`.
2. **Short-Term (P1):** Monitor upstream Jest (`30.5.2`) / Nodemon (`3.1.14`) releases for clean dev-only `glob`/`minimatch` resolutions (production audit is already `0` vulnerabilities on both `server/` and `client/`); delete unused `client/src/components/Navbar.jsx`; expand backend integration coverage for `staleDetector.js`, CORS rejection, and certifications CRUD.
3. **Medium-Term (P2):** Lazy-load heavy authenticated routes (`Analytics`, `InterviewPrep`, `DSA`, `Goals`) to split the `1.11 MB` (`1,113.67 kB`) main JS bundle; add `compression`, search debouncing (300ms), and React Query (or centralized cache); decouple write-on-read side effects out of `GET /api/goals` and `GET /api/dashboard`.
