# CareerTrack Testing & CI Guide

CareerTrack verifies backend services, API integration behavior against an ephemeral MongoDB instance, frontend React components, utility helpers, linting, and production bundling without requiring external database credentials or live cloud infrastructure.

---

## 1. Test Suites Overview

| Layer | Framework / Runner | Scope | Latest Local Result |
| --- | --- | --- | --- |
| **Server Unit Tests** | Node.js Test Runner (`node --test services/*.test.js`) | `19` test files covering domain rules, readiness/skill engines, env validation, rate limiters, shutdown controller, analytics, job filtering, and goal plans | `99/99` passed (`12` suites) |
| **Server Integration Tests** | Jest + Supertest + `mongodb-memory-server` (`12.0.0`) | `server/tests/integration/api.integration.test.js` covering auth/cookies, CSRF, `tokenVersion`, user isolation, Zod validation, rate limiters, caching headers, shutdown `503`, and job reporting | `32/32` passed (`1` suite) |
| **Frontend Component Tests** | Vitest (`5.1.2`) + React Testing Library (`16.3.3`) + `jsdom` (`29.1.1`) | `11` suites (`ToastContext`, `AuthContext`, `Dashboard`, `DSA`, `Projects`, `Applications`, `Jobs`, `Skills`, `Goals`, `Analytics`, `Account`) | `146/146` passed (`11` suites) |
| **Frontend Utility Tests** | Node.js Test Runner (`node --test`) | `client/src/utils/profileDomain.test.js` verifying domain resolution, no-op save prevention, and rollback helpers | `4/4` passed (`1` suite) |

**Total Automated Tests Verified Locally:** **281 tests across 32 test files** (`0` failed, `0` skipped).

---

## 2. Running Checks Locally

All commands can be run from the repository root (`CareerTrack/`):

### Backend Verification
```bash
# 1. Server entry syntax check
node --check server/server.js

# 2. Backend unit test suite
npm --prefix server test

# 3. Backend integration suite (starts an in-memory MongoDB server automatically)
npm --prefix server run test:integration
```

> **Note:** `mongodb-memory-server` downloads or caches a local MongoDB binary on first run. Ensure initial network access when warming the binary cache, or run `npm --prefix server test` for pure offline unit checks.

### Frontend Verification
```bash
# 1. React component & context tests (Vitest + RTL)
npm --prefix client test

# 2. Domain profile helper unit tests
node --test client/src/utils/profileDomain.test.js

# 3. Linter (Oxlint — exits 0 on 0 errors; non-blocking warnings reported)
npm --prefix client run lint

# 4. Vite production build
npm --prefix client run build
```

---

## 3. Dependency Security Audits

```bash
# Production dependencies only (recommended release gate)
npm --prefix server audit --omit=dev
npm --prefix client audit --omit=dev

# Full trees including devDependencies
npm --prefix server audit
npm --prefix client audit
```

**Latest Observed Audit Status:**
- `server` production (`--omit=dev`): **0 vulnerabilities**
- `client` production & full tree: **0 vulnerabilities**
- `server` full tree (including devDependencies): **19 moderate** (`0` critical, `0` high, `0` low) inside `jest@30.5.2` and `nodemon` dev dependency chains (`glob` / `minimatch` transitive paths).

---

## 4. GitHub Actions CI Workflow (`.github/workflows/ci.yml`)

The workflow triggers automatically on `push` and `pull_request` events targeting `main` and `master`, using **`ubuntu-latest`**, **Node.js `22`**, npm dependency caching, and deterministic **`npm ci`** installs across two parallel jobs:

1. **`server-tests` (`Server Unit & Integration Tests`):**
   - `npm --prefix server ci`
   - `node --check server/server.js`
   - `npm --prefix server test`
   - `npm --prefix server run test:integration` *(runs with `NODE_ENV: test`, a CI-only dummy `JWT_SECRET`, `CLIENT_URL: http://localhost:5173`, and ephemeral `mongodb-memory-server`)*
2. **`client-build` (`Client Tests, Lint & Build`):**
   - `npm --prefix client ci`
   - `npm --prefix client test`
   - `node --test client/src/utils/profileDomain.test.js`
   - `npm --prefix client run lint`
   - `npm --prefix client run build`

### Local vs Remote CI Status
- Every command defined in `.github/workflows/ci.yml` has been **executed and verified locally** in this repository (`node --check`, `99` server unit tests, `32` integration tests, `146` Vitest tests, `4` profile utility tests, `oxlint` `0` errors, and `vite build`).
- **Remote GitHub Actions execution status:** Not yet executed on GitHub for the latest unpushed commits; pushing `main` to `origin` will trigger the updated `CareerTrack CI` workflow run remotely.
