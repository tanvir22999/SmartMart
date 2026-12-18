# SRS implementation status — integration branch

**SRS:** SmartMart Software Requirements Specification v1.0  
**Review date:** 2026-12-17  
**Branch:** `integration/phase1-review-fixes`  
**Purpose:** Evidence-based status for the requirements touched by this integration work. This is not a claim that all Phase 1 requirements or the full SRS are complete.

## Status rules

- **CODE PRESENT — VALIDATION PENDING:** implementation and regression tests are present, but the current branch has not yet passed the required CI verification.
- **PARTIAL:** some acceptance criteria are implemented, while required fields, data sources, UI, infrastructure or acceptance evidence remain missing.
- **NOT IMPLEMENTED:** no complete implementation is present in this branch.
- **DEFERRED BY SRS PHASE:** the SRS assigns the requirement to a later phase.

No requirement is marked **VERIFIED** until the relevant tests and acceptance checks pass on this branch.

## Customer requirements

| Requirement | Current status | Evidence and remaining gap |
|---|---|---|
| FR-CUS-001 Registration and OTP | **PARTIAL** | Registration, hashed OTP storage, 60-second resend cooldown, five-per-hour resend cap, delivery-status reporting and no production OTP logging are implemented in `apps/api/src/auth/auth.service.ts`. Phone SMS delivery is not integrated; production explicitly reports `NOT_CONFIGURED`. Email provider/domain configuration is also a deployment prerequisite. The SRS requires phone verification before first order. |
| FR-CUS-002 Sign-in, sign-out and sessions | **CODE PRESENT — VALIDATION PENDING** | 15-minute access tokens, 30-day rotating refresh tokens, HttpOnly cookie, token-reuse session revocation, session-aware `AuthGuard`, cross-tab refresh coordination and session cleanup are in `apps/api/src/auth/` and `apps/web/src/lib/api-client.ts`. Regression coverage: `refresh-cookie.e2e-spec.ts`, `session-cleanup.service.spec.ts`, `api-client.test.ts`. |
| FR-CUS-003 Password change, recovery and sessions | **CODE PRESENT — VALIDATION PENDING** | `POST /auth/password/forgot|reset|change`, `GET/DELETE /auth/sessions` (`apps/api/src/auth/password.service.ts`); web `/forgot-password` and `/account/security`. 15-minute single-use hashed code, same answer for unknown/unverified/phone identifiers, 60 s cooldown and 5/hour cap, 5 guesses per code, change needs the current password (throttled, 400 not 401), all other sessions revoked, email security notice and audit entry after every change. Local evidence: `password-recovery.e2e-spec.ts` (10 tests), `password-recovery.test.tsx`, Playwright `password-recovery.spec.ts` (mocked API) and one real-browser run against the live API. **Gaps:** codes go by email only (SMS not configured); notices need `RESEND_API_KEY`; CI result pending. |
| FR-CUS-004 Customer profile and picture | **NOT IMPLEMENTED** | Full profile editing, profile-picture upload and image metadata stripping are not complete. |
| FR-CUS-008 Product search | **PARTIAL** | Public catalogue search, category/brand/model/name matching, active verified-shop filtering, pagination and trigram/synonym query handling are present. Spelling suggestions, notify-me and measured p95 acceptance are not complete. |
| FR-CUS-009 Bangla and English search | **PARTIAL** | Unicode normalization, Bangla digit normalization and synonym expansion are present in `apps/api/src/catalogue/search-query.ts`. The SRS 100-pair bilingual accuracy test has not been run. |
| FR-CUS-010 Filter and sort | **PARTIAL** | Price, category, brand, condition, distance and both in-stock/out-of-stock filtering are supported. Rating and delivery filters remain unavailable because rating/review and delivery data are not complete. |
| FR-CUS-012 Product details | **PARTIAL** | Product detail and offer pages exist. Product image/video gallery, complete specifications, warranty and delivery details are not complete. |
| FR-CUS-013 Compare same product across shops | **PARTIAL** | Comparison uses product identity rather than variant identity and flags different products. Missing delivery, rating or other seller data must display as not stated; full media/specification coverage remains incomplete. |
| FR-CUS-014 Best-option highlights | **PARTIAL** | Cheapest and nearest labels are emitted only when the source data supports them. Lowest-total is withheld while delivery charges are unknown; best-rated is withheld until review data meets the SRS minimum. Delivery-based labels are Phase 3 in the SRS. |
| FR-CUS-015 Current or manual location | **PARTIAL** | Browser geolocation is used in catalogue search. Full district/area/map-point manual selection and device persistence are not complete. |
| FR-CUS-016 Nearby shops on map and list | **NOT IMPLEMENTED** | No complete nearby-shop map/list experience or radius workflow is present. |
| FR-CUS-017 Public shop page, hours and directions | **NOT IMPLEMENTED** | Public shop profile, weekly hours, special closures, open/closed boundary logic and directions are not complete. |
| FR-CUS-018 Nearest affordable shop | **PARTIAL** | Distance-aware offers and active-branch/in-stock filtering are present. The SRS price-plus-distance weighted ranking and explanation are not implemented. |

## Seller requirements

| Requirement | Current status | Evidence and remaining gap |
|---|---|---|
| FR-SEL-001 Business registration | **CODE PRESENT — VALIDATION PENDING** | Seller registration and business/shop creation routes are present. Independent current-branch E2E verification is pending. |
| FR-SEL-002 Business verification | **PARTIAL** | Required document types, private upload, content-based MIME checks, 5 MB limit, admin review, MORE_INFO/resubmission, audit and short-lived document links are implemented. Local files now use AES-256-GCM at rest and unattached uploads expire after 24 hours. Production managed object storage, key provisioning/rotation and current-branch E2E pass are still pending. |
| FR-SEL-003 Business profile and media | **PARTIAL** | Business profile and verification foundation exist. Complete profile/media management and all acceptance criteria are not complete. |
| FR-SEL-004 Branch hours and closures | **NOT IMPLEMENTED** | Full opening hours, special closures and delivery configuration are not complete. |
| FR-SEL-006 Product listing creation | **PARTIAL** | Seller can create listings with category, brand selection, condition, price, stock and category-defined product/variant attributes. Complete description, product media, warranty, return and delivery fields/UI remain incomplete. |
| FR-SEL-007 Listing editing and lifecycle | **PARTIAL** | Listing update, activation/deactivation and soft archive are present. Full edit coverage and all acceptance criteria remain pending. |
| FR-SEL-008 Product images and videos | **NOT IMPLEMENTED** | Seller product-media upload, ordering, cover selection, alt text and video handling are not complete. Verification-document uploads do not satisfy this requirement. |
| FR-SEL-009 Category attributes and brand | **PARTIAL** | Dynamic category-defined product/variant attributes and active-brand selection are present. Seller brand suggestions, admin merge/approval workflow and complete management UI are not complete. |

## Administrator requirements

| Requirement | Current status | Evidence and remaining gap |
|---|---|---|
| FR-ADM-001 Secure admin sign-in with MFA | **NOT IMPLEMENTED** | Role-protected admin routes exist, but the required MFA flow is not complete. |
| FR-ADM-002 Admin dashboard | **NOT IMPLEMENTED** | Full dashboard metrics and operational views are not complete. |
| FR-ADM-006 Seller management | **PARTIAL** | Admin verification queue and seller verification details exist. Complete seller management/search and suspension workflows remain incomplete. |
| FR-ADM-007 Approve/reject business verification | **CODE PRESENT — VALIDATION PENDING** | Conditional transactional decision, APPROVE/REJECT/MORE_INFO, resubmission lifecycle, document-view audit and shop activation are present. Regression tests cover concurrent decisions and MORE_INFO; CI execution is pending. |
| FR-ADM-008 Suspend/reactivate accounts | **NOT IMPLEMENTED** | Reasoned suspension/reactivation and immediate session revocation workflow are not complete. |
| FR-ADM-010 Category management | **PARTIAL** | Category hierarchy API (max depth 3, hard delete refused when in use, audit) plus `GET /admin/categories` and the admin UI at `/admin/categories` (add, edit, order, deactivate, delete unused) are present with unit, e2e and mocked/live browser evidence. Gaps: reparenting/move, drag reorder, CI result pending. |
| FR-ADM-011 Brand and attribute management | **PARTIAL** | Brand/category-attribute APIs and before/after audit snapshots exist. Complete admin UI, seller suggestions and merge workflows are pending. |

## Security, storage and data-integrity requirements

| Area | Current status | Evidence and remaining gap |
|---|---|---|
| Refresh-token security | **CODE PRESENT — VALIDATION PENDING** | Rotation, reuse revocation, 15-minute/30-day defaults, session-aware guard and retention cleanup have regression coverage. CI pending. |
| OTP abuse protection | **CODE PRESENT — VALIDATION PENDING** | 60-second resend cooldown, five-per-hour per-user resend cap and production-safe logging are implemented. SMS delivery remains unconfigured. |
| Private verification storage | **PARTIAL** | AES-256-GCM local-disk encryption, restrictive file permissions, private access links and 24-hour unattached-upload cleanup are implemented. A managed production object-storage provider, key rotation and backup/recovery procedure remain deployment work. |
| Stock history integrity | **CODE PRESENT — VALIDATION PENDING** | Append-only stock-movement trigger and inventory-delete restriction are present in the catalogue migration. E2E regression coverage is added; CI pending. |
| Catalogue/admin concurrency | **CODE PRESENT — VALIDATION PENDING** | Conditional transactional product and verification decisions, plus before/after category-attribute audit, have regression tests. CI pending. |
| Database migration status | **VALIDATION IN PROGRESS** | Disposable PostgreSQL CI applies migrations and runs `prisma migrate status`. Schema-diff command has been updated for Prisma 7 and must produce a reviewed report before drift can be marked verified. |
| Performance and availability | **NOT VERIFIED** | No current-branch load test, p95 benchmark, production uptime or recovery evidence is available. |
| Production deployment configuration | **BLOCKED** | Vercel project currently has no environment variables and no production deployment. `NEXT_PUBLIC_API_URL` therefore falls back to localhost; a real deployed API URL and production secrets must be configured before preview/production API flows can be verified. |

## Current verification evidence

- Vercel preview production build: **READY** at commit `7418f1a10cd1a0a252e71bccae7c9750029334a0`. This verifies the web build only, not API runtime behavior.
- Disposable PostgreSQL migration application and `prisma migrate status`: passed in an earlier CI run with seven migrations. The latest branch still requires a green full CI run.
- API/web type checks, lint, unit tests, API E2E, browser E2E and both production builds: **not yet all verified on the current branch**.
- Schema drift: pending successful Prisma 7 diff output and review of any SQL-only objects.

## Phase 1 completion statement

**Phase 1 is not complete.** Several Must Have requirements remain unimplemented or partial, especially customer password recovery/profile, complete product media and seller listing fields, location/map/shop discovery, admin MFA/dashboard/suspension, rating/delivery data, and production storage/API deployment. Do not mark the project or these requirements complete until their acceptance criteria have evidence.
