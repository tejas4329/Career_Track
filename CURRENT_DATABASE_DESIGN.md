# CareerTrack — Current Database Design (`CURRENT_DATABASE_DESIGN.md`)

> **Scope & Evidence Basis:** All collections, field definitions, validation rules, relationships, and indexes below are **confirmed findings** inspected directly in `server/models/*.js` and `server/services/`. Actual runtime MongoDB index builds on a remote Atlas/local instance were not inspected directly and are noted where relevant.

---

## 1. Database Technology & Connection Lifecycle

- **Engine & ODM:** MongoDB connected via **Mongoose `^9.13.6`** (`server/config/db.js`).
- **Connection Options & Lifecycle:**
  - Connects with `serverSelectionTimeoutMS: 10000`. Calls `process.exit(1)` on initial connection failure.
  - Attaches idempotent connection event listeners (`disconnected`, `reconnected`, `error`) for runtime observability.
  - Bounded graceful/fatal shutdown (`server/utils/shutdown.js`, `server/server.js`) stops `node-cron` jobs, rejects new requests (`503` + `Connection: close`), drains active HTTP connections (`10s` graceful / `2s` fatal), and closes `mongoose.connection` (`3s` graceful / `1.5s` fatal).

---

## 2. Collection & Relationship Overview

CareerTrack defines **14 Mongoose models** (`server/models/`):

```
User (1) ──┬──< DSAProblem (N) ──[catalogId]──> CatalogProblem (1)
           ├──< Project (N)
           ├──< Application (N) ──[embedded]──< InterviewRound (N)
           │        ├──[catalogJobId]──> CatalogJob (1)
           │        └──[liveJobId]─────> LiveJob (1)
           ├──< WeeklyGoal (N)
           ├──< Activity (N)                     [TTL: 90 days]
           ├──< ScoreSnapshot (N)                [Unique/day per user]
           ├──< QuestionProgress (N) ──[questionId]──> Question (1)
           └──< TestAttempt (N) ──[questionIds[]]────> Question (M)
                                    └──[answers.questionId]──> Question (1)

Standalone Seeded / Cached Collections:
- CatalogProblem (core75, sql30 sheets)
- CatalogJob (curated domain roles)
- LiveJob (TTL: 48 hours; Greenhouse / Lever / Adzuna cache)
- GoalTemplate (per-domain plan & task templates)
- Question (domain interview bank: mcq & explain)
```

---

## 3. Detailed Schemas, Embedded Documents, Validation Rules & Indexes

### 3.1 `User` (`server/models/User.js`)
- **Purpose:** Authenticated candidate account, active domain/targets, skill ratings, and embedded verified certifications.
- **Embedded Subdocuments:**
  - `certifications`: `certificationSchema` (`{ name* [trim], organization* [trim], issueDate [Date, default now], credentialUrl [trim], relatedSkills [String[]], timestamps: true }`)
  - `skills`: `Array` (stores `{ name, rating }` skill self-rating entries; schema-less `Mixed[]` array mutated via `markModified('skills')`)
  - `targets`: `{ dsaProblems: Number (min: 1, default: 150) }`
- **Core Fields & Validation:**
  - `name` (`String`, required, trim), `email` (`String`, required, **unique**, lowercase, trim), `password` (`String`, required, `minlength: 6`, bcrypt-hashed in `pre('save')` with salt rounds `10`; helper `matchPassword`)
  - `domain` (`String`, enum `['mern', 'data_analyst']`, default `'mern'`)
  - `targetRole` (`String`, default `'MERN Developer'`)
  - `bio`, `githubUrl`, `linkedinUrl`, `resumeUrl` (`String`, default `''`)
  - `tokenVersion` (`Number`, default `0`; incremented on password or email change to revoke prior JWTs)
  - `timestamps: true`
- **Indexes:** Single-field **unique** index on `email`.

### 3.2 `CatalogProblem` (`server/models/CatalogProblem.js`)
- **Purpose:** Global curated practice sheet problems (`core75` for MERN, `sql30` for Data Analyst).
- **Fields & Validation:**
  - `title` (`String`, required, trim), `slug` (`String`, required, trim, lowercase)
  - `topic` (`String`, required, trim), `difficulty` (`String`, required, enum `['easy', 'medium', 'hard']`, lowercase)
  - `platform` (`String`, required, default `'LeetCode'`), `url` (`String`, default `''`)
  - `sheet` (`String`, required, lowercase, trim), `domain` (`String`, required, enum `['mern', 'data_analyst']`)
  - `order` (`Number`, default `0`), `timestamps: true`
- **Indexes:**
  - Compound: `{ domain: 1, sheet: 1, topic: 1 }`
  - Single-field: `{ slug: 1 }`
  - Compound **unique**: `{ sheet: 1, slug: 1 }`

### 3.3 `DSAProblem` (`server/models/DSAProblem.js`)
- **Purpose:** User's custom practice problems and user-specific progress rows linked to `CatalogProblem`.
- **Relationships:** `userId` (`ObjectId` ref `User`, required), `catalogId` (`ObjectId` ref `CatalogProblem`, nullable `default: null`).
- **Fields & Validation:**
  - `problemName` (`String`, required, trim), `platform` (`default: 'LeetCode'`), `problemUrl` (`default: ''`)
  - `type` (`enum: ['dsa', 'sql', 'python']`, default `'dsa'`)
  - `topic` (`String`, required), `difficulty` (`required`, `enum: ['Easy', 'Medium', 'Hard']`)
  - `status` (`required`, `enum: ['Solved', 'Attempted', 'Revisit', 'Todo', 'In Progress', 'Not Started', 'not started', 'solved', 'attempted', 'revisit', 'todo']`, default `'Solved'`)
  - `solvedDate` (`Date`, default `now`), `notes` (`String`), `timestamps: true`
- **Indexes:**
  - Single-field: `userId`, `catalogId`
  - Compound: `{ userId: 1, createdAt: -1 }`
  - Compound **partial unique**: `{ userId: 1, catalogId: 1 }` with `partialFilterExpression: { catalogId: { $type: 'objectId' } }` (prevents duplicate progress docs per catalog problem while allowing multiple custom problems with `catalogId: null`)

### 3.4 `Project` (`server/models/Project.js`)
- **Purpose:** User portfolio projects feeding skill evidence and readiness project score.
- **Relationships:** `userId` (`ObjectId` ref `User`, required).
- **Fields & Validation:**
  - `name` (`String`, required, trim), `description` (`String`, required), `technologies` (`String[]`, default `[]`), `checklist` (`String[]`, default `[]` — domain-specific completion keys normalized/deduplicated in controller)
  - `status` (`required`, `enum: ['Planning', 'In Progress', 'Completed']`, default `'In Progress'`)
  - `githubUrl`, `liveUrl` (`String`, trim), `startDate`, `endDate` (`Date`), `timestamps: true`
- **Indexes:**
  - Single-field: `userId`
  - Compound: `{ userId: 1, createdAt: -1 }`

### 3.5 `Application` (`server/models/Application.js`)
- **Purpose:** Job application pipeline tracking + embedded interview rounds + optional links to curated/live jobs.
- **Relationships:**
  - `userId` (`ObjectId` ref `User`, required)
  - `catalogJobId` (`ObjectId` ref `CatalogJob`, default `null`)
  - `liveJobId` (`ObjectId` ref `LiveJob`, default `null`)
- **Embedded Subdocuments:**
  - `interviewRounds` (aliased + virtual `rounds`): `interviewRoundSchema` (`{ roundName* [trim], roundType [enum: 'Technical' | 'OA' | 'System Design' | 'HR' | 'Behavioral' | 'Other', default 'Technical'], date [Date], status [enum: 'Upcoming' | 'Completed' | 'Cancelled' | 'Passed' | 'Failed', default 'Upcoming'], notes, timestamps: true }`)
- **Fields & Validation:**
  - `company*`, `role*`, `jobUrl`, `location`, `dateApplied` (`Date`, default `null`)
  - `status` (`required`, `enum: ['Saved', 'Applied', 'Online Assessment', 'Interview', 'Selected', 'Rejected', 'Withdrawn']`, default `'Applied'`)
  - `source` (`enum: ['manual', 'catalog', 'live']`, default `'manual'`), `externalJobKey` (`String`, default `null`), `notes`, `timestamps: true` (`toJSON/toObject: { virtuals: true }`)
- **Indexes:**
  - Single-field: `userId`, `catalogJobId`, `liveJobId`
  - Compound: `{ userId: 1, createdAt: -1 }`
  - Compound **partial unique**: `{ userId: 1, catalogJobId: 1 }` (`catalogJobId: { $type: 'objectId' }`)
  - Compound **partial unique**: `{ userId: 1, externalJobKey: 1 }` (`externalJobKey: { $type: 'string' }`)

### 3.6 `CatalogJob` (`server/models/CatalogJob.js`)
- **Purpose:** Curated job board directory per domain with broken-link crowd reporting.
- **Fields & Validation:** `company*`, `slug*` (**unique**, lowercase), `title*`, `domain*` (`enum: ['mern', 'data_analyst']`), `location`, `level` (`enum: ['Intern', 'New Grad', 'Junior', 'Associate', 'Entry Level']`), `skills` (`String[]`), `url`, `notes`, `brokenReports` (`Number`, min `0`), `reportedBy` (`ObjectId[]` ref `User`, default `[]`, stripped from API responses), `isBroken` (`Boolean`, promoted at `3` unique reports), `lastReportedAt` (`Date`), `active` (`Boolean`, default `true`), `order` (`Number`), `timestamps: true`.
- **Indexes:** Single-field **unique** on `slug`, single-field on `domain`, compound `{ domain: 1, active: 1, order: 1 }`.

### 3.7 `LiveJob` (`server/models/LiveJob.js`)
- **Purpose:** Ephemeral cache of live job listings pulled from Greenhouse, Lever, and Adzuna.
- **Fields & Validation:** `externalId*`, `source*` (`enum: ['greenhouse', 'lever', 'adzuna']`, lowercase), `company*`, `title*`, `location`, `url*`, `postedAt`, `domain*` (`enum: ['mern', 'data_analyst']`), `domains` (`String[]`), `fetchedAt` (`Date`, required, default `now`), `timestamps: true`.
- **Indexes:**
  - Single-field: `domain`, `domains`
  - Compound **unique**: `{ source: 1, externalId: 1 }`
  - **TTL index**: `{ fetchedAt: 1 }` (`expireAfterSeconds: 172800` = **48 hours**)
  - Compound: `{ domain: 1, fetchedAt: -1 }`

### 3.8 `GoalTemplate` (`server/models/GoalTemplate.js`)
- **Purpose:** Seeded weekly goal and actionable task templates per domain.
- **Fields & Validation:** `key*` (**unique**, lowercase), `domain*`, `title*`, `description`, `kind*` (`enum: ['auto', 'task']`), `metric` (`enum: ['problems_solved', 'applications_added', 'rounds_completed', 'sheet_topic_solved', 'projects_completed', 'mock_tests_completed', 'questions_answered', null]`), `target` (`min: 1`), `minTarget` (`min: 1`), `maxTarget` (`min: 1`), `topic`, `level` (`enum: ['beginner', 'intermediate', 'advanced', 'all']`), `focusSkills` (`String[]`), `priority` (`enum: ['high', 'medium', 'low']`), `estimatedMinutes` (`min: 0`), `active` (`Boolean`), `timestamps: true`.
- **Indexes:** Single-field **unique** on `key`, single-field on `domain`, compound `{ domain: 1, active: 1 }`.

### 3.9 `WeeklyGoal` (`server/models/WeeklyGoal.js`)
- **Purpose:** User's active weekly auto-tracked goals, task checklist items, and custom goals.
- **Relationships:** `userId` (`ObjectId` ref `User`, required).
- **Fields & Validation:** `title*`, `category*` (`enum: ['DSA', 'Applications', 'Skills', 'Projects', 'Learning', 'Other']`), `metric` (`enum: ['problems_solved', 'applications_added', 'projects_completed', 'rounds_completed', 'sheet_topic_solved', 'mock_tests_completed', 'questions_answered', 'custom']`), `templateKey` (`default: null`), `kind` (`enum: ['auto', 'task', 'custom']`), `topic`, `description`, `proofUrl`, `carriedOver` (`Boolean`), `estimatedMinutes` (`min: 0`), `focusSkills` (`String[]`), `target*` (`min: 1`), `currentProgress` (`min: 0`), `startDate`, `endDate`, `weekStart`, `weekEnd*`, `status` (`enum: ['Not Started', 'In Progress', 'Completed', 'Expired']`), `completedAt` (`Date`), `timestamps: true` + `pre('save')` hook syncing `startDate`/`weekStart` and `endDate`/`weekEnd`.
- **Indexes:**
  - Single-field: `userId`, `templateKey`
  - Compound **partial unique**: `{ userId: 1, templateKey: 1, weekStart: 1 }` (`templateKey: { $type: 'string' }`)
  - Compound: `{ userId: 1, createdAt: -1 }`

### 3.10 `Activity` (`server/models/Activity.js`)
- **Purpose:** Rolling 90-day user activity feed.
- **Relationships:** `userId` (`ObjectId` ref `User`, required).
- **Fields & Validation:** `type*` (`enum: ['problem', 'project', 'application', 'goal', 'skill', 'profile', 'round', 'quiz']`), `action*` (`enum: ['created', 'updated', 'completed', 'deleted']`), `message*`, `createdAt` (`Date`, default `now`), `timestamps: false`.
- **Indexes:** Single-field on `userId`; compound `{ userId: 1, createdAt: -1 }`; **TTL index** `{ createdAt: 1 }` (`expireAfterSeconds: 7776000` = **90 days**).

### 3.11 `ScoreSnapshot` (`server/models/ScoreSnapshot.js`)
- **Purpose:** Daily readiness score snapshots for historical trends and weekly deltas.
- **Relationships:** `userId` (`ObjectId` ref `User`, required).
- **Fields & Validation:** `date*` (`Date`, normalized to midnight UTC via `pre('save')`), `score*` (`Number`, `0–100`), `breakdown` (`{ dsa, projects, applications, skills }`), `createdAt`, `timestamps: false`.
- **Indexes:** Single-field on `userId`; compound **unique** `{ userId: 1, date: 1 }`.

### 3.12 `Question` (`server/models/Question.js`)
- **Purpose:** Domain interview question bank (`mcq` and `explain` types).
- **Fields & Validation:** `key*` (**unique**, lowercase), `domain*` (`enum: ['mern', 'data_analyst']`), `topic*`, `difficulty` (`enum: ['easy', 'medium', 'hard']`, lowercase), `type*` (`enum: ['mcq', 'explain']`, lowercase), `prompt*`, `options` (`String[]`), `correctIndex` (`Number`, nullable), `modelAnswer`, `explanation`, `tags` (`String[]`), `active` (`Boolean`), `timestamps: true`.
- **Indexes:** Single-field **unique** on `key`, single-field on `domain`, compound `{ domain: 1, topic: 1, difficulty: 1 }`.

### 3.13 `QuestionProgress` (`server/models/QuestionProgress.js`)
- **Purpose:** Per-user question bookmarks, spaced-repetition status, confidence ratings, and attempt statistics.
- **Relationships:** `userId` (`ObjectId` ref `User`, required), `questionId` (`ObjectId` ref `Question`, required).
- **Fields & Validation:** `status` (`enum: ['not_started', 'practiced', 'mastered', 'needs revision']`), `bookmarked` (`Boolean`), `confidence` (`Number`, `1–5`, nullable), `lastAttemptAt`, `nextReviewDate`, `attempts` (`min: 0`), `correctCount` (`min: 0`), `timestamps: true`.
- **Indexes:** Single-field on `userId`, `questionId`, `nextReviewDate`; compound **unique** `{ userId: 1, questionId: 1 }`.

### 3.14 `TestAttempt` (`server/models/TestAttempt.js`)
- **Purpose:** Server-graded quiz attempts (`topic_quiz`), timed mocks (`mock_test`), and weak-topic drills (`daily_five`).
- **Relationships:** `userId` (`ObjectId` ref `User`, required), `questionIds` (`ObjectId[]` ref `Question`), embedded `answers[].questionId` (`ObjectId` ref `Question`).
- **Embedded Subdocuments:**
  - `answers`: `quizAnswerSchema` (`_id: false`; `{ questionId*, topic, selectedIndex, textAnswer, selfRatedConfidence [1–5], isCorrect, flagged, timeSpentSeconds [min 0], answeredAt }`)
  - `topicBreakdown`: `topicBreakdownSchema` (`_id: false`; `{ topic*, total*, correct*, accuracy* }`)
  - `config`: `{ preset, questionCount, durationMinutes, topics[], difficultyMix: { easy, medium, hard }, negativeMarking, negativePenalty, sourceLabel }`
- **Fields & Validation:** `type` (`enum: ['topic_quiz', 'mock_test', 'daily_five']`), `status` (`enum: ['in_progress', 'submitted', 'expired']`), `deadline`, `domain*` (`enum: ['mern', 'data_analyst']`), `topic`, `difficulty`, `startedAt*`, `submittedAt`, `score` (`0–100`), `rawScore`, `maxScore`, `accuracy` (`0–100`), `timeUsedSeconds` (`min: 0`), `correctCount`, `totalQuestions`, `timestamps: true`.
- **Indexes:** Single-field on `userId`, `status`, `domain`; compound `{ userId: 1, domain: 1, submittedAt: -1 }` and `{ userId: 1, type: 1, status: 1 }`.

---

## 4. Index Summary (48 Declared Indexes, Excluding `_id`)
- **Unique Indexes (12):** `User.email`, `CatalogJob.slug`, `GoalTemplate.key`, `Question.key`, `CatalogProblem.{sheet,slug}`, `LiveJob.{source,externalId}`, `QuestionProgress.{userId,questionId}`, `ScoreSnapshot.{userId,date}`, plus **4 partial unique** indexes (`DSAProblem.{userId,catalogId}`, `Application.{userId,catalogJobId}`, `Application.{userId,externalJobKey}`, `WeeklyGoal.{userId,templateKey,weekStart}`).
- **Compound Indexes (20):** The `8` compound-unique indexes above plus `12` non-unique query indexes (`Activity`, `Application`, `CatalogJob`, `CatalogProblem`, `DSAProblem`, `GoalTemplate`, `LiveJob`, `Project`, `Question`, `TestAttempt` ×2, `WeeklyGoal`).
- **TTL Indexes (2):** `Activity.createdAt` (`90d`), `LiveJob.fetchedAt` (`48h`).
- **Non-Unique Single-Field Indexes (22):** `21` field-level `index: true` properties + `CatalogProblem.{slug: 1}`.

---

## 5. Assumptions & Unverified Runtime Items
- **Unverified in Production DB:** `User.skills` is stored as an untyped `Array` (`Mixed[]`), so schema-level validation does not reject malformed skill objects outside controller checks. Partial unique indexes require `autoIndex: true` (Mongoose default) or manual index sync in production to prevent duplicate inserts under concurrency.
