# CareerTrack Technical Documentation Index

Welcome to the technical documentation for **CareerTrack**, a MERN-stack placement preparation and career readiness platform. For the project overview, screenshots, and quick start guide, see the repository [README](../README.md).

---

## Documentation Directory

| Document | Audience & Purpose |
| --- | --- |
| [**Architecture Overview (`CURRENT_ARCHITECTURE.md`)**](./CURRENT_ARCHITECTURE.md) | System architecture, folder layout, Express middleware order, frontend/backend modules, readiness scoring engine, and cross-module data flows |
| [**API Reference (`CURRENT_API_DOCUMENTATION.md`)**](./CURRENT_API_DOCUMENTATION.md) | All 74 Express API endpoints, auth requirements, Zod validation schemas, rate-limit buckets, HTTP status codes, and response shapes |
| [**Database Design (`CURRENT_DATABASE_DESIGN.md`)**](./CURRENT_DATABASE_DESIGN.md) | All 14 Mongoose schemas, field constraints, embedded subdocuments, TTL policies, user-ownership scoping, and 48 declared indexes |
| [**Security & Reliability (`SECURITY.md`)**](./SECURITY.md) | Cookie-only JWT sessions, strict Origin CSRF protection, `tokenVersion` revocation, per-user/IP rate limiters, `CRON_SECRET` validation, no-store headers, and graceful shutdown |
| [**Testing & CI (`TESTING_AND_CI.md`)**](./TESTING_AND_CI.md) | Backend unit (`99`), Jest + `mongodb-memory-server` integration (`32`), Vitest component (`146`), and Node utility (`4`) suites, plus `.github/workflows/ci.yml` documentation |
| [**Deployment Guide (`DEPLOYMENT_GUIDE.md`)**](./DEPLOYMENT_GUIDE.md) | Production environment validation, MongoDB & seed prerequisites, HTTPS cross-site cookie considerations, build/start commands, `/api/health`, and launch checklist |
| [**Feature Status (`CURRENT_FEATURE_STATUS.md`)**](./CURRENT_FEATURE_STATUS.md) | Module-by-module implementation matrix across all 10 application pages plus landing tour, noting partial features and limitations |
| [**Architecture Gap Analysis (`ARCHITECTURE_GAP_ANALYSIS.md`)**](./ARCHITECTURE_GAP_ANALYSIS.md) | Known code duplications, remaining non-blocking technical debt (e.g., route code-splitting, search debouncing), and P0–P2 roadmap |
| [**Project Statistics (`PROJECT_STATS.md`)**](./PROJECT_STATS.md) | Quantitative inventory of routes, components, Mongoose models/indexes, seeded content, and code metrics |
