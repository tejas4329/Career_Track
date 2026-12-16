# CareerTrack — Architecture Gap & Quality Analysis (`ARCHITECTURE_GAP_ANALYSIS.md`)

> **Scope & Evidence Basis:** All gaps, duplications, performance bottlenecks, test gaps, and counts below are **confirmed findings** observed directly in `HEAD` (`ecfa000`, `2026-12-16`) source files, `package.json`, `.github/workflows/ci.yml`, and local test/lint/build runs (`npm test`, `npm run test:integration`, `oxlint`, `vite build`). Runtime query timings under production MongoDB load were **not measured**, and `npm audit` was **not re-executed** during this offline verification pass (last observed `2026-12-14`, prior to adding 4 Vitest/RTL devDependencies in `client/`).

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

### 3.1 Package Vulnerabilities (Historical `npm audit` Snapshot, `2026-12-14` — Live Re-Scan Unavailable Offline)
- **`client/` (prior to adding 4 Vitest/RTL devDependencies) — 3 High Severity Vulnerabilities:**
  - `react-router` / `react-router-dom` (`7.0.0 - 7.18.4`): Unauthenticated DoS (`GHSA-2rq8-3rm6-2w8f`) and Prototype Pollution (`GHSA-qhgm-jj2j-75wj`). Fix available via `npm audit fix`.
  - `follow-redirects` (`1.16.0 - 1.16.1`): Cross-realm credential/header leak on redirect (`GHSA-mrwp-f3q8-3g9p`). Fix available via `npm audit fix`.
- **`server/` — 25 Vulnerabilities (20 Moderate, 1 High, 4 Critical):**
  - **Critical (4 via `mongodb` driver in `mongoose` & `mongodb-memory-server`):** SRV validation bypass (`GHSA-qmhq-mh7j-xr7c`), timeout response cross-user leak (`GHSA-77w5-j825-v4qm`), OIDC token leak (`GHSA-c5cf-gf4q-92vj`). Fix requires major bump (`--force` / `mongoose` upgrade evaluation).
  - **High (1):** `body-parser <1.20.9` DoS (`GHSA-27r3-jxmh-p828`). Fix available via `npm audit fix`.
  - **Moderate (20):** `qs` (`GHSA-6pq8-jhm2-2vcw`), plus dev-only `glob` / `minimatch` via `jest` and `nodemon`.
- *Note:* Live `npm audit` against the npm registry was not re-executed during the `2026-12-16` offline pass; status of newly added client test devDependencies is unavailable offline.

### 3.2 Application Security & Integrity Risks
- **Dual Token Storage (`localStorage` + `httpOnly` Cookie):** `AuthContext.jsx` persists JWT in `localStorage` (`careertrack_token`) and `axios.js` injects it in `Authorization` headers. While convenient across cross-origin deployments, any future XSS would allow token exfiltration from `localStorage`.
- **No Token Revocation / Password-Change Invalidation:** JWTs remain valid for 7 days (`generateToken.js`) even after a password change (`PUT /api/settings`), because `User` lacks a `passwordChangedAt` or `tokenVersion` check in `protect`.
- **Unvalidated External URLs in Legacy/Freeform Redirects & ReDoS Care:** `escapeRegex` properly sanitizes `$regex` inputs in `dsaController`, `projectController`, `applicationController`, avoiding ReDoS. Good practice already in place.
- **`unhandledRejection` Logs Without Process Exit (`server/server.js:216`):** Logs `[Unhandled Rejection]` and continues running with potentially corrupted in-memory state instead of failing fast or triggering graceful shutdown.
- **Cross-Process / Multi-Instance Goal Cap & Null-Template Concurrency (`goalPlanService.js`):** `withUserGoalLock` serializes `acceptWeeklyPlanForUser` per user within a single Node.js process, and MongoDB's partial unique index handles concurrent identical `templateKey` inserts. However, across horizontally scaled instances or simultaneous `POST /api/goals` / `POST /api/goals/:id/repeat` calls near the `100`-goal cap, strict cross-process atomicity cannot be enforced without replica-set transactions or an atomic per-user counter lock.

---

## 4. Performance & Scalability Concerns

1. **No Server-Side Pagination on User Lists:** `GET /api/dsa`, `GET /api/projects`, `GET /api/applications`, and `GET /api/goals` return entire collections per user. Currently bounded only by `USER_RESOURCE_LIMITS` (`500` problems, `200` apps, `100` goals, `100` projects), which limits catastrophic growth but still scales poorly on mobile/slow links if limits are raised.
2. **Missing `.lean()` and Field Projections on Hot Read Endpoints:** `dashboardController.js` (`DSAProblem`, `Project`, `Application`, `WeeklyGoal`), `dsaController.js`, `projectController.js`, `applicationController.js`, `skillController.js`, `readinessController.js`, and `analyticsController.js` hydrate full Mongoose documents where read-only plain objects (`.lean()`) would halve memory & CPU overhead.
3. **N+1 Sequential Writes on Quiz Submit (`interviewController.js:277–298`):** Iterates over `graded.results` performing sequential `QuestionProgress.findOne` + `progress.save()` per question instead of `bulkWrite` or parallel `Promise.all`. *(Compare with `mockController.js` which uses `Promise.all` or batch ops—still worth standardizing.)*
4. **No Compression Middleware or In-Memory Catalog Cache:** Express responses do not use `compression()`, authenticated `GET` routes do not set `Cache-Control: no-store` (relying on weak ETags), and static catalog queries (`CatalogProblem`, `GoalTemplate`) hit MongoDB on every request rather than caching in memory with seed invalidation.
5. **No Client Query Cache or Code Splitting Beyond Landing:**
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
- **Server Tests (`15` unit files / `74` passing tests + `1` integration file / `21` passing tests):**
  - Now covers `GET /api/analytics` & conversion formulas, `POST /api/settings/reset-demo` (both demo accounts), `/api/admin/*` (`CRON_SECRET` & `?domain=` validation), `PUT /api/dsa/:id`, `Project.checklist`, and Weekly Goals batch capacity/concurrency.
  - **Remaining backend test gaps:** Rate limiting (`429`), CORS rejection (`403`), dedicated `staleDetector.js` unit tests, certification CRUD integration tests, and `POST /api/goals` / `POST /api/goals/:id/repeat` quota integration checks.
- **Client Tests (`9` test files / `140` passing tests):**
  - Vitest + React Testing Library (`npm --prefix client test` -> **`136/136` passed** across `8` component/context suites: `ToastContext`, `Projects`, `Applications`, `Skills`, `Dashboard`, `DSA`, `Goals`, `Analytics`), plus `node --test client/src/utils/profileDomain.test.js` (`4/4` passed).
  - **Remaining client test gaps:** `Jobs.jsx`, `InterviewPrep.jsx`, `Account.jsx`, `Login.jsx`, `Register.jsx`, and `pages/landing/*` still have no component tests, and **GitHub Actions CI (`.github/workflows/ci.yml`) currently runs `oxlint` and `vite build` on `client/` but omits `npm --prefix client test`**.

---

## 6. Prioritized Recommendations (For Future Work — No Changes Made Here)

1. **Immediate (P0):** Add `npm --prefix client test` (and `node --test client/src/utils/profileDomain.test.js`) to `.github/workflows/ci.yml` so the 140 frontend tests run automatically on every push/PR; add component tests for `Account.jsx`, `Jobs.jsx`, and `InterviewPrep.jsx`.
2. **Short-Term (P1):** Run `npm audit fix` on `client/` (`react-router-dom`, `follow-redirects`) and `server/` (`body-parser`, `qs`), plan `mongoose` major upgrade assessment for MongoDB driver advisories, add `tokenVersion`/`passwordChangedAt` invalidation in `protect`, and delete unused `client/src/components/Navbar.jsx`.
3. **Medium-Term (P2):** Lazy-load heavy authenticated routes (`Analytics`, `InterviewPrep`, `DSA`, `Goals`) to split the `1.13 MB` JS bundle; add `.lean()`, `compression`, search debouncing (300ms), and React Query (or centralized cache); decouple write-on-read side effects out of `GET /api/goals` and `GET /api/dashboard`.
