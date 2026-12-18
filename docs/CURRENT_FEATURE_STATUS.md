# CareerTrack — Current Feature Status (`CURRENT_FEATURE_STATUS.md`)

> **Scope & Evidence Basis:** All feature statuses, APIs, database dependencies, and remaining issues below are **confirmed findings** observed directly across `client/src/pages/*.jsx`, `server/controllers/*.js`, `server/services/*.js`, `server/models/*.js`, and test suites on `main` (`2026-12-18`). Interactive behavior is verified via Vitest + React Testing Library (`146/146` tests), Node `profileDomain` helper tests (`4/4`), server unit tests (`99/99`), and Jest + `mongodb-memory-server` integration tests (`32/32`).

---

## 1. Dashboard (`client/src/pages/Dashboard.jsx`)

- **Implemented Features:**
  - Greeting, domain role badge, quick CTA buttons (`+ Practice DSA` / SQL & Python equivalent, `Add Application`).
  - Placement Readiness Assessment card with weighted score ring (`0–100`), 7-day score delta + inline SVG sparkline, domain breakdown modal (`How is this calculated?`), and area breakdown rows.
  - 4 stat cards (Practice solved vs target + difficulty counts, Projects summary, Applications pipeline counts, Weekly Goals completion count + next unfinished task).
  - 90-day Practice Heatmap (`GET /api/dashboard/heatmap`).
  - Rule-based Suggested Next Steps (`generateSuggestions`, max 4 prioritized cards), Upcoming Interview Rounds list (sorted ascending, `date >= today`), Interview Prep quick card (`weakestTopic`, quick quiz link, **Daily 5** mock launcher), and Recent Activity feed (`GET /api/activity?limit=6`).
  - Domain reactivity (`useEffect` keyed on `authUser?.domain`).
- **Partially Implemented Features:** *(none)*
- **Missing Features:** Dashboard customization/pinning; exportable readiness report.
- **Working APIs:** `GET /api/dashboard`, `GET /api/dashboard/heatmap`, `GET /api/activity?limit=6`, `POST /api/mocks/daily-five`.
- **Database Dependencies:** `User`, `DSAProblem`, `Project`, `Application`, `WeeklyGoal`, `TestAttempt`, `QuestionProgress`, `CatalogProblem`, `ScoreSnapshot`, `Activity`.
- **Known Issues:** Dashboard loads all 7 user collections into Node memory on every visit (no Redis/React Query cache or MongoDB aggregation pipeline). `fetchDashboardData` fetches `/dashboard` without `.lean()` on 5 collections.

---

## 2. DSA / Domain Practice (`client/src/pages/DSA.jsx`)

- **Implemented Features:**
  - Dual views: **Catalog Sheet** (`Core 75` for MERN, `SQL 30` for Data Analyst) and **My Custom Problems**.
  - Catalog progress stats, "Next up" weakest-topic recommendation, collapsible topic accordions, inline status selector (`Not Started`, `Attempted`, `Solved`, `Revisit`), notes & solved-date modal, and search/topic/difficulty/status filtering.
  - Full CRUD for custom problems (`dsa` / `sql` / `python`) with `type`, platform, URL, topic, difficulty, status, solvedDate, notes; quick add via `?action=add` (Command Palette).
  - Resource quota check (`500` problems max per user).
- **Partially Implemented Features:** Custom problem queries fetch unpaginated lists; switching domain changes active catalog sheet automatically, while custom problems list stores all problem types in one view unless filtered manually.
- **Missing Features:** Server-side pagination; code snippet/solution attachment; spaced-repetition reminders for `Revisit` DSA items.
- **Working APIs:** `GET /api/catalog`, `PATCH /api/catalog/:id/progress`, `GET /api/dsa`, `POST /api/dsa`, `GET /api/dsa/:id`, `PUT /api/dsa/:id`, `DELETE /api/dsa/:id`.
- **Database Dependencies:** `CatalogProblem`, `DSAProblem`, `Activity`.
- **Known Issues:** Updating catalog progress or custom problem status does not automatically refresh a cached readiness score elsewhere unless navigating back to Dashboard/Analytics (since no shared client query cache exists).

---

## 3. Projects (`client/src/pages/Projects.jsx`)

- **Implemented Features:**
  - Summary counters (`total`, `Completed`, `In Progress`, `Planning`).
  - Search (title/description/technologies) and status filter (`GET /api/projects`).
  - Full CRUD modal (name, description, comma-separated technologies, domain-specific `checklist` checkboxes, status, `githubUrl`, `liveUrl`, `startDate`, `endDate`) with client + server URL validation and `100` projects quota.
  - Persisted `Project.checklist` (`String[]`, default `[]`) displayed with progress indicators on cards (`checklist` omitted on update preserves existing items; `[]` clears them) and evaluated by `suggestionEngine.js`.
  - Project technologies automatically feed Skill Evidence (`skillCalculator.js`) and Readiness Project Score.
- **Partially Implemented Features:** *(none)*
- **Missing Features:** Screenshot/thumbnail upload; GitHub repo metadata sync.
- **Working APIs:** `GET /api/projects`, `POST /api/projects`, `GET /api/projects/:id`, `PUT /api/projects/:id`, `DELETE /api/projects/:id`.
- **Database Dependencies:** `Project`, `Activity`.
- **Known Issues:** Search input queries on every keystroke without a 300ms debounce.

---

## 4. Applications and Interview Rounds (`client/src/pages/Applications.jsx`)

- **Implemented Features:**
  - Pipeline stage funnel counters (`Saved`, `Applied`, `OA`, `Interview`, `Selected`, `Rejected`), with `Withdrawn` supported in the status dropdown and `StatusBadge`.
  - Search (`company`, `role`, `location`, `notes`), status filter, sorting (`newest`, `oldest`, `company`).
  - Full Application CRUD with `Saved` ↔ `Applied` `dateApplied` handling and `200` apps quota.
  - Expandable accordion per application for embedded **Interview Rounds** CRUD (`roundName`, `roundType`, `date`, `status`, `notes`; max `30` rounds/app).
  - **Prep for this round** button on scheduled `Technical` or `OA` rounds that launches a domain-targeted mock test (`POST /api/mocks` with `preset: 'round_prep'`).
- **Partially Implemented Features:** *(none on core tracker)*
- **Missing Features:** Server-side pagination; calendar export (`.ics`) or email/push round reminders; Kanban drag-and-drop board view.
- **Working APIs:** `GET/POST /api/applications`, `GET/PUT/DELETE /api/applications/:id`, `POST /api/applications/:id/rounds`, `PUT/DELETE /api/applications/:id/rounds/:roundId`, `POST /api/mocks`.
- **Database Dependencies:** `Application` (embedded `interviewRounds`), `CatalogJob`, `LiveJob`, `Activity`.
- **Known Issues:** Search input triggers `API.get` on every keystroke without debouncing.

---

## 5. Skills (`client/src/pages/Skills.jsx`)

- **Implemented Features:**
  - Domain-scoped skill matrix grouped into categories (`Backend`, `Frontend`, `Database`, `Analytics`, `Tools`).
  - Evidence-based skill scoring (`0–100`) combining projects (direct + implied skills), practice/topic completions, verified certifications, and optional self-ratings (`Beginner` 10 / `Intermediate` 20 / `Advanced` 30).
  - Alias normalization (`server/config/skillAliases.js`, e.g., `Express` ↔ `Express.js`, `Postgres` ↔ `PostgreSQL`).
  - Filter tabs (`all`, `needsAttention`, `coreOnly`) and modal to update self-rating (`POST /api/skills/self-rating`).
- **Partially Implemented Features:** Self-rating modal updates `user.skills`, but does not update `AuthContext.user.skills` locally afterward (only re-fetches `/skills`).
- **Missing Features:** Explicit skill endorsement via Interview Prep quiz mastery (currently `skillCalculator.js` uses projects, DSA problems, certifications, and self-ratings, not `QuestionProgress`/`TestAttempt`).
- **Working APIs:** `GET /api/skills`, `POST /api/skills/self-rating`.
- **Database Dependencies:** `User`, `Project`, `DSAProblem`.
- **Known Issues:** *(none critical)*

---

## 6. Weekly Goals (`client/src/pages/Goals.jsx`)

- **Implemented Features:**
  - Dual grouping: **Targets** (live computed progress bars for `problems_solved`, `sheet_topic_solved`, `applications_added`, `projects_completed`, `rounds_completed`, `mock_tests_completed`, `questions_answered`) and **Tasks** (checkable action items with `estimatedMinutes` and optional `proofUrl`).
  - **Rule-based Weekly Plan generator** (`GET /api/goals/plan`): paces practice at 4-week average +20%, targets weakest core skill, adds application goal if no applications in 14 days, adds prep task if interview round within 7 days, carries over up to 2 unfinished items, avoids active duplicates, and lets users swap via **Template Browser Drawer** (filterable by domain, level, skill).
  - Idempotent batch plan acceptance (`POST /api/goals/plan/accept`) inside `acceptWeeklyPlanForUser` (`goalPlanService.js`): deduplicates both against active-week goals and within the incoming batch before writes, enforces the `100`-goal total cap atomically per batch (allowing duplicate-only retries at `>= 100` goals and rejecting overflowing batches with `400` without partial creation), serializes concurrent per-user acceptances within a single Node process (`withUserGoalLock`), and recovers from cross-process `E11000` races on `{ userId, templateKey, weekStart }`.
  - Week summary card (`X of Y done`) + **Plan next week** carryover + **Repeat** button + custom Goal modal + `100` goals quota.
- **Partially Implemented Features:** `server/data/goals/java_backend.json` (`10` templates) exists and is filterable in `Template Browser`, even though `java_backend` is not an active domain in `DOMAINS` (`mern` and `data_analyst` only).
- **Missing Features:** Multi-week historical goal archive view UI (`GET /api/goals/summary?week=last` exists on backend, UI primarily focuses on current/next plan).
- **Working APIs:** `GET /api/goals`, `POST /api/goals`, `PUT /api/goals/:id`, `DELETE /api/goals/:id`, `POST /api/goals/:id/repeat`, `POST /api/goals/:id/complete`, `GET /api/goals/plan`, `POST /api/goals/plan/accept`, `GET /api/goals/templates`, `GET /api/goals/summary`.
- **Database Dependencies:** `WeeklyGoal`, `GoalTemplate`, `DSAProblem`, `Application`, `Project`, `TestAttempt`, `QuestionProgress`, `User`, `Activity`.
- **Known Issues:** `GET /api/goals` performs synchronous `.save()` writes inside a `for` loop if any auto goal transitions to `Completed` or `Expired` on read (write-on-read side effect); `withUserGoalLock` only serializes `acceptWeeklyPlanForUser` within a single Node process.

---

## 7. Analytics (`client/src/pages/Analytics.jsx`)

- **Implemented Features:**
  - Recharts visualizations (light & dark theme aware via `chartPalette.js`): Readiness Score Trend line chart (**Last 30 Days** and **Last 90 Days** toggles via `GET /api/readiness/history`), Application Pipeline funnel bar chart (`Saved`, `Applied`, `OA`, `Interview`, `Selected`, `Rejected`, `Withdrawn`), Practice Difficulty pie/donut chart, Top Solved Topics bar chart, Top Project Technologies bar chart.
  - Application conversion KPIs (`analyticsController.js`):
    - **Total Applications** with `${activePipelineCount} active in pipeline` (`Applied + OA + Interview`).
    - **Interview Rate** (`(Interview + Selected) / (Applied + OA + Interview + Selected + Rejected)`) with matching `${Interview + Selected} reached interview stage` subtext.
    - **Selection Rate** (`Selected / (Applied + OA + Interview + Selected + Rejected)`).
    - **Overall Conversion** (`Selected / (Applied + OA + Interview + Selected + Rejected + Withdrawn)`, labeled `"Submitted to selected conversion"` — `Saved` excluded from all rate denominators, `withdrawn` exposed on `applicationMetrics`).
  - Dismissible **Stale Data Heads-Up** notices (`staleDetector.js`: 7d practice inactivity, 14d app inactivity, 14d project inactivity, 30d profile inactivity).
- **Partially Implemented Features:** *(none)*
- **Missing Features:** Analytics does not yet include Interview Prep topic accuracy / mock test progression (those live separately on the `InterviewPrep` `My progress` tab) or domain-filtered problem breakdowns (`dsaAnalytics` mixes all `dsaProblems` regardless of `type` `dsa` vs `sql`).
- **Working APIs:** `GET /api/analytics`, `GET /api/readiness/history?days=`.
- **Database Dependencies:** `User`, `Application`, `DSAProblem`, `Project`, `ScoreSnapshot`.
- **Known Issues:** `staleDetector.js` still emits `/profile` URL (`actionUrl: '/profile'`, which relies on redirect to `/account?tab=profile`) and hardcodes `'DSA Practice'` / `'DSA problem'` copy even for `data_analyst` users.

---

## 8. Profile and Certifications (`client/src/pages/Account.jsx` — `?tab=profile`)

- **Implemented Features:**
  - Unified under `/account?tab=profile` (legacy `/profile` redirects here).
  - Edit `name`, `domain` (`mern` | `data_analyst`), `dsaTarget`, `bio`, `githubUrl`, `linkedinUrl`, `resumeUrl` via `PATCH /api/me`, updating `AuthContext` immediately without page refresh, rolling back domain selection on failure, preventing no-op/double submits, seeding missing domain skills, and recalculating readiness.
  - **Verified Certifications** CRUD (`Add`, `Edit`, `Delete` with `ConfirmDialog`, `relatedSkills` comma-separated tags feeding Skill Evidence; max `50` certs).
- **Partially Implemented Features:** Editing certifications updates `profile` via `fetchProfile()`, and `updateUser(d)` runs on load, keeping `AuthContext` in sync.
- **Missing Features:** Avatar upload; email edit UI (`email` input is `disabled`, though backend `PUT /api/profile` & `PUT /api/settings` accept non-demo `email` changes).
- **Working APIs:** `GET /api/profile`, `PATCH /api/me`, `PUT /api/profile`, `POST /api/profile/certifications`, `PUT /api/profile/certifications/:certId`, `DELETE /api/profile/certifications/:certId`.
- **Database Dependencies:** `User` (embedded `certifications`), `Project`, `DSAProblem`, `Application`, `ScoreSnapshot`, `CatalogProblem`, `Activity`.
- **Known Issues:** *(none critical)*

---

## 9. Settings (`client/src/pages/Account.jsx` — `?tab=security`)

- **Implemented Features:**
  - Consolidated into the **Security** tab of `Account.jsx` (`/account?tab=security`, legacy `/settings` redirects here).
  - **Change Password** (`PUT /api/settings`, disabled on demo accounts both in UI and `403` on backend).
  - **Export Your Data** (`GET /api/me/export` downloads full JSON snapshot of 9 collections).
  - **Reset Demo Data** (`POST /api/settings/reset-demo`, enabled for both `demo@careertrack.dev` via `seedUserData` and `analyst@careertrack.dev` via `seedAnalystData` using `isDemoEmail`).
  - **Sign Out** (`POST /api/auth/logout` clears the `httpOnly` `token` cookie).
  - **Delete Account** (`DELETE /api/me` with password confirmation modal, cascading delete across all collections; blocked for demo accounts).
- **Partially Implemented Features:** *(none)*
- **Missing Features:** Theme selector in Settings (theme switching lives in Sidebar footer and Landing Navbar); per-device session listing/selective revocation (password or email changes increment `user.tokenVersion`, which revokes all prior tokens globally).
- **Working APIs:** `GET /api/settings`, `PUT /api/settings`, `POST /api/settings/reset-demo`, `GET /api/me/export`, `DELETE /api/me`.
- **Database Dependencies:** `User` + all 8 user collections on export/delete (`DSAProblem`, `Project`, `Application`, `WeeklyGoal`, `Activity`, `ScoreSnapshot`, `QuestionProgress`, `TestAttempt`).
- **Known Issues:** `PUT /api/settings` response (`data: { _id, name, email, targetRole }`) omits `domain`.

---

## 10. Additional Implemented Modules Beyond the Original 9

- **Jobs (Discover) (`client/src/pages/Jobs.jsx`):** Curated domain job catalog (`GET /api/jobs/catalog`) + crowd broken-link reporting + 6h-cached live job ingestion from Greenhouse (`GitLab`, `Stripe`), Lever (`Spotify`), and optional Adzuna (`GET /api/jobs/live`) with skill match percentages and idempotent 1-click saving to `Applications`.
- **Interview Prep (`client/src/pages/InterviewPrep.jsx`, `MockTestRunner.jsx`, `MockResultsView.jsx`):** Domain question bank (`mcq` + `explain`, hidden answers until attempted/revealed, bookmarking, confidence ratings, tomorrow revision scheduling), Topic Quizzes, Timed Mock Tests (presets `quick_10`, `standard_30`, `domain_mix`, `round_prep`, `daily_five`, negative marking, per-question autosave, refresh resume via `localStorage` + `GET /api/mocks/:id/state`, strict server deadline enforcement), and Score Trend charts.
- **Public Landing Page (`client/src/pages/landing/`):** Lazy-loaded landing page at `/` for unauthenticated visitors with 1-click Demo sign-in, interactive Hero preview, domain tracks, light/dark Product Tour screenshots + lightbox, FAQ accordion, and CTA.
