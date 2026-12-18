# CareerTrack — Current API Documentation (`CURRENT_API_DOCUMENTATION.md`)

> **Scope & Evidence Basis:** All **74 endpoints**, auth requirements, Zod schemas, rate limits, and status codes below are **confirmed findings** inspected directly in `server/server.js`, `server/routes/*.js`, `server/validators/schemas.js`, and `server/controllers/*.js`. Live runtime payloads depend on database state (e.g., seeded catalogs) and were verified in integration tests (`32/32` passing with `mongodb-memory-server`), not against a live external Atlas cluster.

---

## 1. Global Conventions

- **Base URL:** `/api` (Vite dev proxy forwards `/api/*` -> `http://localhost:5000`).
- **Authentication & CSRF:** Browser clients use `httpOnly` cookie authentication (`withCredentials: true`, no `localStorage` token); `protect` (`server/middleware/authMiddleware.js`) reads `Authorization: Bearer <token>` first and falls back to `req.cookies.token`, verifies signature + `tokenVersion`, and enforces strict `CLIENT_URL` `Origin` validation on unsafe cookie-authenticated mutations (`POST`/`PUT`/`PATCH`/`DELETE`, `403` on missing/untrusted origin). Missing, invalid, or revoked tokens return `401`.
- **Caching & Shutdown Headers:** Express disables `ETag` generation (`app.set('etag', false)`), sets `Cache-Control: no-store` on all `/api` responses (including pre-route errors), and rejects new incoming requests during graceful/fatal shutdown with `503` + `Connection: close`.
- **Validation Error Format (`server/middleware/validate.js`):**
  ```json
  {
    "success": false,
    "message": "Human-readable first error message",
    "errors": [{ "field": "fieldName", "message": "Validation error" }]
  }
  ```
- **Rate Limits (`express-rate-limit`, skipped in `NODE_ENV=test` unless `ENABLE_RATE_LIMIT_TESTS=true`):**
  - Auth login/register (`/api/auth/login`, `/api/auth/register`): **25 requests / 15 min** (per IP).
  - General `/api` (excluding `/api/health`): **400 requests / 15 min** (per IP).
  - Sensitive settings/email updates (`PUT /api/settings`, email-bearing `PUT /api/profile`, `PATCH /api/me`): **20 requests / 15 min** (per user).
  - Password changes (`PUT /api/settings` with `newPassword`): **10 requests / 15 min** (per user).
  - Account deletion (`DELETE /api/me`): **5 requests / 1 hour** (per user).
  - Demo account reset (`POST /api/settings/reset-demo`): **10 requests / 15 min** (per user).
  - Shared catalog job reporting (`POST /api/jobs/catalog/:id/report-broken`): **15 requests / 15 min** (per user).
  - Admin webhooks (`/api/admin/*`): **15 requests / 15 min** (per IP).
- **Payload Size:** `100kb` JSON / URL-encoded body cap (`413` on overflow).

---

## 2. System & Auth Endpoints

| Method | Path | Auth | Validation / Guard | Purpose & Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Checks `mongoose.connection.readyState === 1` | Returns `200` (`status: 'ok'`, `db: 'connected'`) or `503` (`degraded`) |
| `POST` | `/api/auth/register` | Public | `registerBodySchema` (`name`, `email`, `password` ≥6, `confirmPassword`, `domain?`), `authLimiter` | Creates user with domain skills seeded; sets JWT cookie; returns `201` with user + `token` (`400` if duplicate email or mismatch) |
| `POST` | `/api/auth/login` | Public | `loginBodySchema`, `authLimiter` | Authenticates password; sets cookie; returns `200` with normalized user + `token` (`401` on invalid credentials) |
| `POST` | `/api/auth/logout` | Public | — | Clears `token` cookie; returns `200` |
| `GET` | `/api/auth/me` | Private | `protect` | Returns `200` with current user profile normalized with `domain` and `targetRole` |

---

## 3. Account & Self (`/api/me`, `/api/profile`, `/api/settings`)

| Method | Path | Auth | Validation / Guard | Purpose & Response |
| --- | --- | --- | --- | --- |
| `PATCH` | `/api/me` | Private | `updateProfileBodySchema`, demo email lock (`403`) | Updates profile/domain, seeds missing domain skills, updates default target if switching domains, recalculates readiness + snapshot, logs activity; returns `200` with full updated user + labels + `readiness` |
| `GET` | `/api/me/export` | Private | `protect` | Exports all 9 user-scoped collections as downloadable JSON attachment (`careertrack-export.json`) |
| `DELETE` | `/api/me` | Private | `deleteMeBodySchema` (`password`), blocked for demo accounts (`403`) | Verifies password (`401` if wrong), cascades deletion across all 8 user-owned collections + `User`, clears cookie |
| `GET` | `/api/profile/domains` | Public | — | Returns `DOMAINS` configuration map (`mern`, `data_analyst`) |
| `GET` | `/api/profile` | Private | `protect` | Returns full `User` (`-password`) with normalized `domain` & `targetRole` |
| `PUT` | `/api/profile` | Private | `updateProfileBodySchema`, demo email lock (`403`) | Shared handler with `PATCH /api/me` |
| `POST` | `/api/profile/certifications` | Private | `createCertBodySchema`, cap `50` certs | Appends embedded certification, logs activity, returns `201` with updated `certifications[]` |
| `PUT` | `/api/profile/certifications/:certId` | Private | `certParamsSchema`, `updateCertBodySchema` | Updates embedded certification |
| `DELETE` | `/api/profile/certifications/:certId` | Private | `certParamsSchema` | Removes embedded certification |
| `GET` | `/api/settings` | Private | `protect` | Returns `User` (`-password`) with normalized `domain` & `targetRole` |
| `PUT` | `/api/settings` | Private | `settingsUpdateLimiter`, `passwordChangeLimiter`, `updateSettingsBodySchema`, demo email/password lock (`403`) | Updates name/email/password (`currentPassword` verified for both email and password changes; increments `tokenVersion` and rotates cookie/token on email/password update); returns `200` |
| `POST` | `/api/settings/reset-demo` | Private | Requires `isDemoEmail(email)` (`demo@careertrack.dev` or `analyst@careertrack.dev`; `403` otherwise) | Re-runs `seedUserData` (MERN) or `seedAnalystData` (Data Analyst) for `req.user._id` |

---

## 4. Practice & Catalog (`/api/dsa`, `/api/catalog`)

| Method | Path | Auth | Validation / Guard | Purpose & Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/dsa` | Private | `dsaQuerySchema` (`search`, `topic`, `difficulty`, `status`, `sort`, `type`, `customOnly`) | Lists user's problems filtered/sorted (unbounded, no pagination) |
| `POST` | `/api/dsa` | Private | `createDsaBodySchema`, cap `500` problems | Creates custom problem, logs activity, returns `201` |
| `GET` | `/api/dsa/:id` | Private | `idParamSchema` + `userId` filter | Returns single problem (`404` if missing/other user) |
| `PUT` | `/api/dsa/:id` | Private | `idParamSchema`, `updateDsaBodySchema` | Updates problem; logs activity on transition to `Solved` |
| `DELETE` | `/api/dsa/:id` | Private | `idParamSchema` + `userId` filter | Deletes problem (`404` if missing/other user) |
| `GET` | `/api/catalog` | Private | `catalogQuerySchema` (`sheet`, `topic`, `difficulty`) | Returns seeded sheet (`core75` or `sql30` by domain) merged with user's `DSAProblem` progress |
| `PATCH` | `/api/catalog/:id/progress` | Private | `idParamSchema`, `catalogProgressBodySchema` | Upserts user progress (`Not Started`, `Attempted`, `Solved`, `Revisit`, `notes`, `solvedDate`), logs `Solved` activity |

---

## 5. Projects, Applications & Jobs (`/api/projects`, `/api/applications`, `/api/jobs`)

| Method | Path | Auth | Validation / Guard | Purpose & Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/projects` | Private | `projectQuerySchema` (`search`, `status`) | Lists user's projects sorted newest first |
| `POST` | `/api/projects` | Private | `createProjectBodySchema` (includes optional `checklist[]`), cap `100` projects | Creates project (normalizing/deduplicating `checklist`), logs activity, returns `201` |
| `GET` | `/api/projects/:id` | Private | `idParamSchema` + `userId` filter | Returns single project |
| `PUT` | `/api/projects/:id` | Private | `idParamSchema`, `updateProjectBodySchema` (preserves `checklist` if omitted; clears on `[]`) | Updates project, logs activity |
| `DELETE` | `/api/projects/:id` | Private | `idParamSchema` + `userId` filter | Deletes project |
| `GET` | `/api/applications` | Private | `applicationQuerySchema` (`search`, `status`, `sort`) | Lists user's applications with embedded `interviewRounds`/`rounds` |
| `POST` | `/api/applications` | Private | `createApplicationBodySchema`, cap `200` apps | Creates application (clears `dateApplied` if `Saved`), logs activity, returns `201` |
| `GET` | `/api/applications/:id` | Private | `idParamSchema` + `userId` filter | Returns single application |
| `PUT` | `/api/applications/:id` | Private | `idParamSchema`, `updateApplicationBodySchema` | Updates application (`Saved` ↔ `Applied` date logic), logs stage change |
| `DELETE` | `/api/applications/:id` | Private | `idParamSchema` + `userId` filter | Deletes application |
| `POST` | `/api/applications/:id/rounds` | Private | `idParamSchema`, `createRoundBodySchema`, cap `30` rounds/app | Adds embedded round, logs activity, returns `201` |
| `PUT` | `/api/applications/:id/rounds/:roundId` | Private | `roundParamsSchema`, `updateRoundBodySchema` | Updates embedded round |
| `DELETE` | `/api/applications/:id/rounds/:roundId` | Private | `roundParamsSchema` | Removes embedded round |
| `GET` | `/api/jobs/catalog` | Private | `catalogJobsQuerySchema` (`domain`, `search`, `location`, `level`, `sort`, `hideBroken`) | Returns active curated jobs enriched with `matchScore`, `matchedSkills`, `missingSkills`, `isSaved`, and `hasReported` (`reportedBy` stripped) |
| `POST` | `/api/jobs/catalog/:id/save` | Private | `idParamSchema`, cap `200` apps | Idempotently saves curated job as `Saved` application (`201` created / `200` already saved) |
| `POST` | `/api/jobs/catalog/:id/report-broken` | Private | `jobReportLimiter` (`15/15m`), `idParamSchema`, `reportBrokenJobBodySchema` (`.strict()`, optional `reason`) | Atomic per-user deduplication (`409` on repeat), `100`-report cap, promotes `isBroken: true` at `3` distinct user reports; returns `{ _id, brokenReports, isBroken, hasReported, lastReportedAt }` |
| `GET` | `/api/jobs/live` | Private | `liveJobsQuerySchema` (`domain`, `search`, `location`, `refresh`) | Returns cached `LiveJob` openings (auto-refreshes if >6h stale) with inferred skill match & saved flags |
| `POST` | `/api/jobs/live/:id/save` | Private | `idParamSchema`, cap `200` apps | Idempotently saves live job via `externalJobKey` as `Saved` application (`201`/`200`) |

---

## 6. Skills, Weekly Goals, Dashboard, Analytics & Activity

| Method | Path | Auth | Validation / Guard | Purpose & Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/skills` | Private | `protect` | Computes evidence-backed skill levels, core flags, targets, and self-ratings for user's domain |
| `POST` | `/api/skills/self-rating` | Private | `skillRatingBodySchema` | Normalizes skill name and updates `user.skills` self-rating |
| `GET` | `/api/goals/plan` | Private | `goalWeekQuerySchema` (`week`) | Generates up to 6 domain-specific weekly plan suggestions with rationale & carry-over items |
| `POST` | `/api/goals/plan/accept` | Private | `acceptGoalPlanBodySchema` (`metric` nullable/optional), batch cap `100` goals | Inside per-user lock (`withUserGoalLock`), deduplicates against week & batch first (duplicate-only retries return `200` even at `>=100` goals), rejects overflowing new batches (`400`, zero partial writes), recovers from `E11000`, returns `201` or `200` |
| `GET` | `/api/goals/templates` | Private | `goalTemplatesQuerySchema` (`domain`, `level`, `kind`, `skill`) | Lists active `GoalTemplate` entries for browsing/swapping |
| `GET` | `/api/goals/summary` | Private | `goalWeekQuerySchema` (`week`) | Returns completed vs total goal summary for the specified week |
| `GET` | `/api/goals` | Private | `protect` | Lists all goals with auto-progress evaluated on read |
| `POST` | `/api/goals` | Private | `createGoalBodySchema`, cap `100` goals | Creates custom or auto goal, logs activity, returns `201` |
| `POST` | `/api/goals/:id/repeat` | Private | `idParamSchema`, cap `100` goals | Clones goal for next 7-day sprint |
| `POST` | `/api/goals/:id/complete` | Private | `idParamSchema`, `completeTaskGoalBodySchema` | Marks task goal complete/reopened with optional `proofUrl`, logs activity |
| `PUT` | `/api/goals/:id` | Private | `idParamSchema`, `updateGoalBodySchema` | Updates goal fields, progress, or status |
| `DELETE` | `/api/goals/:id` | Private | `idParamSchema` + `userId` filter | Deletes goal |
| `GET` | `/api/dashboard` | Private | `protect` | Returns aggregated user, readiness, suggestions, upcoming interviews, summaries, weekly goals, interview summary, and snapshot trend |
| `GET` | `/api/dashboard/activity` | Private | `activityQuerySchema` (`limit`, max 50) | Alias of `GET /api/activity` |
| `GET` | `/api/dashboard/heatmap` | Private | `protect` | Returns 90-day array of daily solved practice counts and active days |
| `GET` | `/api/analytics` | Private | `protect` | Returns `applicationMetrics` (includes `withdrawn`; `Saved` excluded from rate denominators; `selectionRate` uses non-withdrawn submitted; `conversionRate` includes `Withdrawn`), `dsaAnalytics`, `projectAnalytics`, and `staleNotices` |
| `GET` | `/api/activity` | Private | `activityQuerySchema` (`limit` 1–50) | Lists recent `Activity` entries newest first |
| `GET` | `/api/readiness` | Private | `protect` | Calculates current domain readiness & upserts today's `ScoreSnapshot` |
| `GET` | `/api/readiness/history` | Private | `readinessHistoryQuerySchema` (`days` 1–365) | Returns chronological `ScoreSnapshot` history |

---

## 7. Interview Prep & Timed Mock Tests (`/api/questions`, `/api/quizzes`, `/api/interview`, `/api/mocks`)

| Method | Path | Auth | Validation / Guard | Purpose & Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/questions` | Private | `questionsQuerySchema` (`domain`, `topic`, `difficulty`, `status`, `bookmarked`) | Lists domain questions + user progress; hides `correctIndex`/`modelAnswer`/`explanation` until attempted or revealed |
| `PATCH` | `/api/questions/:id/progress` | Private | `idParamSchema`, `questionProgressPatchSchema` | Saves bookmark, confidence (1–5), status, reveal, or inline practice attempt + spaced-repetition `nextReviewDate` |
| `POST` | `/api/quizzes` | Private | `startQuizBodySchema` (`topic`, `count` 1–25, `difficulty`) | Starts `topic_quiz` `TestAttempt` (prioritizing needs-revision/unattempted) with answers stripped (`201`) |
| `POST` | `/api/quizzes/:id/submit` | Private | `idParamSchema`, `submitQuizBodySchema` | Grades quiz on server, updates `QuestionProgress` & revision queue, logs activity |
| `GET` | `/api/interview/summary` | Private | `protect` | Returns topic accuracy, weakest topics, and recent attempts |
| `GET` | `/api/interview/trend` | Private | `protect` | Returns score trend (last 10 attempts) and topic progression over time |
| `POST` | `/api/mocks` | Private | `startMockBodySchema` (`preset`, `questionCount`, `durationMinutes`, `topics`, `difficultyMix`, `negativeMarking`, `negativePenalty`) | Starts timed `mock_test` with server `deadline`, returns stripped questions (`201`) |
| `POST` | `/api/mocks/daily-five` | Private | `protect` | Starts 5-question timed drill prioritizing weakest topics (`201`) |
| `GET` | `/api/mocks/:id/state` | Private | `idParamSchema` + `userId` filter | Returns saved answers, flags, stripped questions (if `in_progress`), and `remainingSeconds` for refresh resume |
| `PATCH` | `/api/mocks/:id/answer` | Private | `idParamSchema`, `autosaveMockAnswerSchema` | Autosaves single answer/flag/timeSpent (`400` `{ expired: true }` if past server `deadline`) |
| `POST` | `/api/mocks/:id/submit` | Private | `idParamSchema`, `submitMockBodySchema` | Server-grades mock (applies negative marking if configured; ignores late payload if past `deadline`, sets status `'expired'` or `'submitted'`), feeds revision queue, logs activity |

---

## 8. Admin / Cron Webhooks (`/api/admin`)

`CRON_SECRET` is optional: leaving it unset or empty disables external admin cron endpoints (`403`). When configured in production, `CRON_SECRET` must contain at least 32 characters (and not use the `.env.example` placeholder). Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

| Method | Path | Auth | Validation / Guard | Purpose & Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/admin/reset-demo` | Secret Header | `x-cron-secret` checked via SHA-256 + `crypto.timingSafeEqual` against `CRON_SECRET` (`403` if missing, empty, or whitespace-only; `401` if invalid) | Resets seeded demo accounts (`demo@careertrack.dev`, `analyst@careertrack.dev`) |
| `POST` | `/api/admin/refresh-jobs` | Secret Header | Same `x-cron-secret` guard; `validate({ query: adminRefreshJobsQuerySchema })` (`?domain=mern\|data_analyst`; `400` on invalid/empty/array) | Forces live job cache refresh for target domain(s) |
