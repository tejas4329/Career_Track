# CareerTrack Project Statistics Report

Generated directly from the repository without modifying application source code. Test, index, middleware, and production build counts reflect the verified state on `main` (`2026-12-18`), while the granular LOC breakdown in Section 6 records the baseline measurement from commit `ecfa000` (`2026-12-16`). Items unavailable in the repository (for example, React Query or standalone `client/src/hooks/`) are explicitly marked rather than estimated.

---

## Summary Table

| Category | Metric | Observed Value | Method |
| --- | --- | --- | --- |
| **Frontend** | `<Route>` definitions | 16 (13 protected/public pages + `/` redirect/landing + 2 legacy redirects + `*` 404) | Read `client/src/App.jsx` |
| **Frontend** | Page modules (`client/src/pages`) | 14 (`13` top-level + `landing/LandingPage.jsx`; plus `9` landing section subcomponents) | File listing of `client/src/pages/` |
| **Frontend** | Reusable components (`client/src/components`) | 18 component files (`27` including `9` landing section components) | File listing of `client/src/components/` & `client/src/pages/landing/` |
| **Frontend** | Custom hooks | `0` in `client/src/hooks/` (directory absent); `3` context hooks (`useAuth`, `useTheme`, `useToast`) | File listing + `Select-String` `export const use` |
| **Frontend** | React Query query keys | `0` (`@tanstack/react-query` not installed or used) | Read `client/package.json` & search `client/src/` |
| **Backend** | Express endpoints | 74 (`1` direct `GET /api/health` + `73` across `20` route files) | Parsed `server/server.js` + `server/routes/*.js` |
| **Backend** | Route files / Controllers / Services / Middleware | `20` routes, `17` controllers, `16` service modules (`13` core + `3` job providers) + `accountSecurity.js`, `4` middleware | Directory listing of `server/` |
| **Database** | Mongoose models | 14 models | Directory listing of `server/models/` |
| **Database** | Declared indexes (excl. `_id`) | 48 total (`12` unique, `20` compound, `2` TTL, `22` non-unique single-field; `8` overlap as compound-unique) | Parsed `unique`, `index`, `Schema.index` across `server/models/*.js` |
| **Seeded Content** | Catalog problems | 105 (`core75`: `75`, `sql30`: `30`) | Parsed `server/data/catalog.json` |
| **Seeded Content** | Interview questions | 16 (`mern`: `8`, `data_analyst`: `8`) | Parsed `server/data/questions/*.json` |
| **Seeded Content** | Goal/task templates | 31 (`mern`: `11`, `data_analyst`: `10`, `java_backend`: `10`) | Parsed `server/data/goals/*.json` |
| **Seeded Content** | Curated jobs & live sources | 9 curated jobs (`5` MERN, `4` Data Analyst); 3 configured live sources | Parsed `server/data/catalogJobs.json` & `server/config/jobSources.js` |
| **Seeded Content** | Configured domains & skills | 2 domains (`mern`: `11` skills, `data_analyst`: `6` skills) | Imported `server/config/domains.js` |
| **Tests** | Test files & test cases | 32 files, 281 cases (`19` server unit files / `99` cases; `1` server integration / `32` cases; `11` Vitest client files / `146` cases; `1` client Node helper / `4` cases) | Test file listing + runner execution |
| **Tests** | `npm test` (server) | **PASS** (`99/99` passed across `12` suites; `32/32` integration passed) | Ran `npm --prefix server test` & `test:integration` |
| **Tests** | `npm test` (client) | **PASS** (`146/146` Vitest passed across `11` files; plus `4/4` `profileDomain.test.js`) | Ran `npm --prefix client test` & `node --test` |
| **Code Size** | Client LOC (excl. `node_modules`, `dist`, lockfiles) | 22,505 lines across `67` code/config files (`22,396` in `client/src` JS/JSX/CSS — measured `2026-12-16`) | Node line counter over `client/` (`ecfa000`) |
| **Code Size** | Server LOC (excl. `node_modules`, lockfiles, seed JSON) | 18,994 lines across `109` files (`13,695` JS excluding tests — measured `2026-12-16`) | Node line counter over `server/` (`ecfa000`) |
| **Dependencies** | Direct dependencies (`package.json`) | Root: `1` (`0` deps + `1` dev); Client: `17` (`8` + `9`); Server: `16` (`12` + `4`) | Parsed root, `client/`, `server/` `package.json` |
| **Git** | Commits & date range | 49+ commits on `main`; first: `2026-10-14T17:47:15+05:30` | `git rev-list --count HEAD` & `git log` |
| **Build** | Client production bundle (`vite build`) | `1,113.67 kB` main JS + `36.04 kB` landing JS + `87.30 kB` CSS + `1.86 kB` HTML (raw) | Ran `npm --prefix client run build` |

---

## 1. Frontend Inventory

**Method:** Inspected `client/src/App.jsx`, `client/package.json`, and listed files in `client/src/pages`, `client/src/components`, `client/src/context`, and `client/src/utils`.

### Routes & Pages (`16` `<Route>` paths, `14` page components)
- **Public & Root Routes (`client/src/App.jsx`):**
  1. `/` — `HomeRedirect` (renders lazy-loaded `client/src/pages/landing/LandingPage.jsx` when logged out; redirects to `/dashboard` when authenticated)
  2. `/login` — `client/src/pages/Login.jsx`
  3. `/register` — `client/src/pages/Register.jsx`
  4. `*` — `client/src/pages/NotFound.jsx`
- **Protected App Routes (`ProtectedRoute` + `AppLayout`):**
  5. `/dashboard` — `client/src/pages/Dashboard.jsx`
  6. `/dsa` — `client/src/pages/DSA.jsx`
  7. `/projects` — `client/src/pages/Projects.jsx`
  8. `/applications` — `client/src/pages/Applications.jsx`
  9. `/jobs` — `client/src/pages/Jobs.jsx`
  10. `/skills` — `client/src/pages/Skills.jsx`
  11. `/goals` — `client/src/pages/Goals.jsx`
  12. `/interview` — `client/src/pages/InterviewPrep.jsx`
  13. `/analytics` — `client/src/pages/Analytics.jsx`
  14. `/account` — `client/src/pages/Account.jsx`
- **Legacy Redirect Routes:**
  15. `/profile` — `<Navigate to="/account?tab=profile" replace />`
  16. `/settings` — `<Navigate to="/account?tab=security" replace />`

### Reusable Components (`18` in `client/src/components/`, `9` landing sections)
- **Layout & Navigation (`7` in `client/src/components/`):** `AppLayout.jsx`, `CommandPalette.jsx`, `LoadingSpinner.jsx`, `Navbar.jsx`, `ProtectedRoute.jsx`, `Sidebar.jsx`, `TopHeader.jsx`
- **Common UI Primitives (`9` in `client/src/components/common/`):** `ConfirmDialog.jsx`, `EmptyState.jsx`, `ErrorBoundary.jsx`, `NetworkErrorState.jsx`, `PageHeader.jsx`, `ServerWakeBanner.jsx`, `Skeleton.jsx` (exports 5 skeleton primitives), `StatCard.jsx`, `StatusBadge.jsx`
- **Interview Feature Components (`2` in `client/src/components/interview/`):** `MockResultsView.jsx`, `MockTestRunner.jsx`
- **Landing Section Subcomponents (`9` in `client/src/pages/landing/`):** `CtaBanner.jsx`, `FaqSection.jsx`, `FeaturesSection.jsx`, `HeroSection.jsx`, `HowItWorksSection.jsx`, `LandingFooter.jsx`, `LandingNavbar.jsx`, `ScreenshotsSection.jsx`, `TracksSection.jsx`

### Custom Hooks & React Query
- **Custom Hooks (`client/src/hooks/`):** `0` standalone files (`client/src/hooks/` does not exist).
- **Context Consumer Hooks (`3` exported in `client/src/context/`):** `useAuth` (`AuthContext.jsx`), `useTheme` (`ThemeContext.jsx`), `useToast` (`ToastContext.jsx`).
- **React Query Query Keys:** `0` — `@tanstack/react-query` is not listed in `client/package.json` and no `QueryClient`, `useQuery`, or `useMutation` calls exist in `client/src/`.

---

## 2. Backend Architecture & Endpoints

**Method:** Parsed all `app.use` mounts and direct `app.get` routes in `server/server.js`, all `router.<method>` and `router.route(...)` declarations across `server/routes/*.js`, and counted files in `server/routes/`, `server/controllers/`, `server/services/`, and `server/middleware/`.

- **Route files:** `20` (`server/routes/*.js`)
- **Controllers:** `17` (`server/controllers/*.js`; `adminRoutes.js` invokes services inline without a controller file)
- **Services:** `16` non-test modules (`13` in `server/services/*.js` + `3` in `server/services/jobProviders/*.js`: `adzuna.js`, `greenhouse.js`, `lever.js`)
- **Middleware:** `3` (`authMiddleware.js`, `errorMiddleware.js`, `validate.js`)
- **Total Express Endpoints:** **74**

### Endpoints Grouped by Resource

| Resource | Mount Prefix | Count | Endpoints |
| --- | --- | --- | --- |
| **Health** | `/api/health` | 1 | `GET /api/health` |
| **Auth** | `/api/auth` | 4 | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| **Current User (`/me`)** | `/api/me` | 3 | `PATCH /api/me`, `GET /api/me/export`, `DELETE /api/me` |
| **DSA / Practice** | `/api/dsa` | 5 | `GET /api/dsa`, `POST /api/dsa`, `GET /api/dsa/:id`, `PUT /api/dsa/:id`, `DELETE /api/dsa/:id` |
| **Catalog Sheet** | `/api/catalog` | 2 | `GET /api/catalog`, `PATCH /api/catalog/:id/progress` |
| **Jobs** | `/api/jobs` | 5 | `GET /api/jobs/catalog`, `POST /api/jobs/catalog/:id/save`, `POST /api/jobs/catalog/:id/report-broken`, `GET /api/jobs/live`, `POST /api/jobs/live/:id/save` |
| **Projects** | `/api/projects` | 5 | `GET /api/projects`, `POST /api/projects`, `GET /api/projects/:id`, `PUT /api/projects/:id`, `DELETE /api/projects/:id` |
| **Applications & Rounds** | `/api/applications` | 8 | `GET /api/applications`, `POST /api/applications`, `GET /api/applications/:id`, `PUT /api/applications/:id`, `DELETE /api/applications/:id`, `POST /api/applications/:id/rounds`, `PUT /api/applications/:id/rounds/:roundId`, `DELETE /api/applications/:id/rounds/:roundId` |
| **Profile & Certifications** | `/api/profile` | 6 | `GET /api/profile/domains`, `GET /api/profile`, `PUT /api/profile`, `POST /api/profile/certifications`, `PUT /api/profile/certifications/:certId`, `DELETE /api/profile/certifications/:certId` |
| **Dashboard** | `/api/dashboard` | 3 | `GET /api/dashboard`, `GET /api/dashboard/activity`, `GET /api/dashboard/heatmap` |
| **Weekly Goals & Plans** | `/api/goals` | 10 | `GET /api/goals/plan`, `POST /api/goals/plan/accept`, `GET /api/goals/templates`, `GET /api/goals/summary`, `GET /api/goals`, `POST /api/goals`, `POST /api/goals/:id/repeat`, `POST /api/goals/:id/complete`, `PUT /api/goals/:id`, `DELETE /api/goals/:id` |
| **Skills** | `/api/skills` | 2 | `GET /api/skills`, `POST /api/skills/self-rating` |
| **Analytics** | `/api/analytics` | 1 | `GET /api/analytics` |
| **Settings** | `/api/settings` | 3 | `POST /api/settings/reset-demo`, `GET /api/settings`, `PUT /api/settings` |
| **Activity** | `/api/activity` | 1 | `GET /api/activity` |
| **Readiness** | `/api/readiness` | 2 | `GET /api/readiness`, `GET /api/readiness/history` |
| **Admin (Cron)** | `/api/admin` | 2 | `POST /api/admin/reset-demo`, `POST /api/admin/refresh-jobs` |
| **Interview Questions** | `/api/questions` | 2 | `GET /api/questions`, `PATCH /api/questions/:id/progress` |
| **Topic Quizzes** | `/api/quizzes` | 2 | `POST /api/quizzes`, `POST /api/quizzes/:id/submit` |
| **Interview Summary & Trend** | `/api/interview` | 2 | `GET /api/interview/summary`, `GET /api/interview/trend` |
| **Timed Mock Tests** | `/api/mocks` | 5 | `POST /api/mocks`, `POST /api/mocks/daily-five`, `GET /api/mocks/:id/state`, `PATCH /api/mocks/:id/answer`, `POST /api/mocks/:id/submit` |

---

## 3. Database Models & Indexes

**Method:** Listed `server/models/*.js` and parsed all field-level (`unique: true`, `index: true`) and schema-level (`schema.index(...)`) index declarations across every model file.

- **Mongoose Models (`14`):** `Activity`, `Application`, `CatalogJob`, `CatalogProblem`, `DSAProblem`, `GoalTemplate`, `LiveJob`, `Project`, `Question`, `QuestionProgress`, `ScoreSnapshot`, `TestAttempt`, `User`, `WeeklyGoal`
- **Declared Indexes (excluding default `_id`):** **44 total** (`19` explicit `schema.index(...)` + `21` field `index: true` + `4` field `unique: true`)
  - **Unique indexes (`12`):** `4` single-field + `8` compound (`4` partial unique)
  - **Compound indexes (`16`):** `8` compound-unique + `8` non-unique compound
  - **TTL indexes (`2`):** `Activity.createdAt` (`7,776,000s` = 90 days) and `LiveJob.fetchedAt` (`172,800s` = 48 hours)
  - **Non-unique, non-TTL single-field indexes (`22`):** `21` field-level `index: true` + `1` explicit `{ slug: 1 }` on `CatalogProblem`

### Per-Model Index Breakdown

| Model | Field `index: true` | Unique Indexes | Compound Indexes (Non-Unique) | TTL Indexes | Other Explicit |
| --- | --- | --- | --- | --- | --- |
| `Activity` | `userId` (1) | — | — | `{ createdAt: 1 }` (90d) | — |
| `Application` | `userId`, `catalogJobId`, `liveJobId` (3) | `{ userId, catalogJobId }` (partial), `{ userId, externalJobKey }` (partial) | — | — | — |
| `CatalogJob` | `domain` (1) | `slug` (field unique) | `{ domain, active, order }` | — | — |
| `CatalogProblem` | — | `{ sheet, slug }` | `{ domain, sheet, topic }` | — | `{ slug: 1 }` |
| `DSAProblem` | `userId`, `catalogId` (2) | `{ userId, catalogId }` (partial) | — | — | — |
| `GoalTemplate` | `domain` (1) | `key` (field unique) | `{ domain, active }` | — | — |
| `LiveJob` | `domain`, `domains` (2) | `{ source, externalId }` | `{ domain, fetchedAt: -1 }` | `{ fetchedAt: 1 }` (48h) | — |
| `Project` | `userId` (1) | — | — | — | — |
| `Question` | `domain` (1) | `key` (field unique) | `{ domain, topic, difficulty }` | — | — |
| `QuestionProgress` | `userId`, `questionId`, `nextReviewDate` (3) | `{ userId, questionId }` | — | — | — |
| `ScoreSnapshot` | `userId` (1) | `{ userId, date }` | — | — | — |
| `TestAttempt` | `userId`, `status`, `domain` (3) | — | `{ userId, domain, submittedAt: -1 }`, `{ userId, type, status }` | — | — |
| `User` | — | `email` (field unique) | — | — | — |
| `WeeklyGoal` | `userId`, `templateKey` (2) | `{ userId, templateKey, weekStart }` (partial) | `{ userId, createdAt: -1 }` | — | — |

---

## 4. Seeded Content & Domain Configuration

**Method:** Parsed `server/data/catalog.json`, `server/data/questions/*.json`, `server/data/goals/*.json`, `server/data/catalogJobs.json`, `server/config/jobSources.js`, and imported `DOMAINS` from `server/config/domains.js`.

- **Catalog Problems (`server/data/catalog.json`):** **105 total**
  - `core75` (`mern`): **75**
  - `sql30` (`data_analyst`): **30**
- **Interview Questions (`server/data/questions/*.json`):** **16 total**
  - `mern.json` (**8**): `JavaScript` (2), `React` (2), `Node.js` (1), `Express` (1), `MongoDB` (1), `REST` (1)
  - `data_analyst.json` (**8**): `SQL` (2), `Statistics` (2), `Excel` (1), `Python-pandas` (2), `Metrics` (1)
- **Goal & Task Templates (`server/data/goals/*.json`):** **31 total**
  - `mern.json` (**11**): `auto` (5), `task` (6)
  - `data_analyst.json` (**10**): `auto` (4), `task` (6)
  - `java_backend.json` (**10**): `auto` (4), `task` (6) *(seeded template file; `java_backend` is not an active entry in `DOMAINS`)*
- **Curated Job Entries (`server/data/catalogJobs.json`):** **9 total** (`mern`: 5, `data_analyst`: 4)
- **Configured Live Job Sources (`server/config/jobSources.js`):** **3 entries in `JOB_SOURCES`** (`GitLab` via `greenhouse`, `Stripe` via `greenhouse`, `Spotify` via `lever`; optional `Adzuna` provider also exists in `server/services/jobProviders/adzuna.js` when env credentials are set)
- **Configured Domains & Skills (`server/config/domains.js`):** **2 active domains**
  - `mern` (**MERN Developer**): **11 skills** (`7` core, `4` optional), `10` practice topics, `6` interview question topics
  - `data_analyst` (**Data Analyst**): **6 skills** (`6` core, `0` optional), `6` practice topics, `5` interview question topics

---

## 5. Tests & Execution Results

**Method:** Listed `*.test.js` / `*.test.jsx` files and executed `npm --prefix server test`, `npm --prefix server run test:integration`, `npm --prefix client test`, and `node --test client/src/utils/profileDomain.test.js`.

- **Total test files:** **25** (`15` server unit files in `server/services/*.test.js`, `1` server integration suite in `server/tests/integration/api.integration.test.js`, `8` client Vitest suites in `client/src/**/*.test.jsx`, `1` client Node helper test in `client/src/utils/profileDomain.test.js`)
- **Total test cases:** **235** (`74` server unit + `21` server integration + `136` client Vitest + `4` client helper)
- **`npm --prefix server test`:** **PASSED** (`74` tests across `10` suites, `0` failures, `7871.12ms`)
- **`npm --prefix server run test:integration`:** **PASSED** (`21` tests in `1` suite, `0` failures, `5.88s`; uses `mongodb-memory-server`)
- **`npm --prefix client test` (`vitest run`):** **PASSED** (`136` tests across `8` files, `0` failures, `14.08s`)
- **`node --test client/src/utils/profileDomain.test.js`:** **PASSED** (`4` tests, `0` failures, `620.85ms`)

---

## 6. Code Size (Lines of Code)

**Method:** Traversed `client/` and `server/` via Node, excluding `node_modules/`, `dist/`, `.git/`, lockfiles (`package-lock.json`), binary assets, and seed data JSON files (`server/data/**/*.json`). Counts include blank lines and comments (`\r?\n` split).

- **Client (`client/` excluding `node_modules`, `dist`, `package-lock.json`, binary assets):** **22,505 lines** across **67 files**
  - Breakdown: `.jsx`: `21,550` | `.css`: `458` | `.js`: `412` | `.json`: `49` | `.html`: `36`
  - (`client/src` source only — `.js`, `.jsx`, `.css`: **22,396 lines** across **62 files**; `52` non-test files: `16,918` lines; `9` test files + `src/test/setup.js`: `5,478` lines across `10` files)
- **Server (`server/` excluding `node_modules`, `package-lock.json`, `server/data/**/*.json`):** **18,994 lines** across **109 files**
  - Breakdown: `.js`: `18,945` (`107` files) | `.json` (`package.json`, `nodemon.json`): `49` (`2` files)
  - (Server `.js` excluding tests & test setup: **13,695 lines** across **90 files**; `16` test files + `tests/jest.env.js`: **5,250 lines** across **17 files**)

---

## 7. Direct Dependencies

**Method:** Counted keys in `dependencies` and `devDependencies` across `package.json`, `client/package.json`, and `server/package.json`.

| Package File | `dependencies` | `devDependencies` | Total Direct |
| --- | --- | --- | --- |
| `package.json` (root) | 0 | 1 | **1** |
| `client/package.json` | 8 | 9 | **17** |
| `server/package.json` | 12 | 4 | **16** |

---

## 8. Git History

**Method:** Executed `git rev-list --count HEAD`, `git log --reverse --format="%H %aI %s" | Select-Object -First 1`, and `git log -n 1 --format="%H %aI %s"`.

- **Total commits on `HEAD` (`main`):** **34**
- **First commit:** `17458c075c66bf0fd4d9cb1292e0be13a3aaec85` — `2026-10-14T17:47:15+05:30` (`feat: complete CareerTrack full-stack placement preparation platform`)
- **Latest commit:** `ecfa000f2dd9b7c5545ebde3bf666dbae920a2af` — `2026-12-16T18:05:55+05:30` (`fix: enforce weekly goals batch capacity`)

---

## 9. Production Client Build

**Method:** Executed `npm run build` (`npm --prefix client run build` -> `vite build`, v8.3.4) and recorded exact emitted chunk sizes (`gzip`).

| Asset | Raw Size | Gzip Size |
| --- | --- | --- |
| `dist/assets/index-bP7UPzYd.js` | `1,125.07 kB` | **`295.92 kB`** |
| `dist/assets/LandingPage-CIjrTMj3.js` | `37.06 kB` | **`8.54 kB`** |
| `dist/assets/index-C-aJ6IfW.css` | `86.84 kB` | **`14.00 kB`** |
| `dist/index.html` | `1.86 kB` | **`0.75 kB`** |
| **Total Emitted Bundle** | **`1,250.83 kB`** | **`319.21 kB`** (`304.46 kB` JS total) |
