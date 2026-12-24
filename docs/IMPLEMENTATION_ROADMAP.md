# SmartMart implementation roadmap

**Date:** 19 December 2026 · **Baseline:** `main` `6b2a893` · Consistent with `docs/SRS_IMPLEMENTATION_STATUS.md` and `docs/SRS_GAP_ANALYSIS.md`.

Rules for every workstream: one PR per workstream, no merge without owner authorization, no production database changes, disposable databases only for tests, Prisma migrations only (inspect the SQL first), real data only.

## Execution order of existing PRs (recommendation; no merges performed)

1. #38 (green, independent) and #37 (after CI rerun).
2. #31 after migration-timestamp fix and rebase on #38.
3. Checkout: schema reconciliation from #36 under D1/D4 (Agent 2), then the backend contract (Agent 3); #35 is evidence only and is not merged as the canonical design. No PR is closed or merged without Owner authorization.
4. Then P1 customer/seller/admin work below.

## P0 — security, data integrity, architecture, blocking defects

| # | Workstream | SRS IDs | Existing | Missing | Depends on | PR / branch | Likely files | Required tests | Acceptance |
|---|---|---|---|---|---|---|---|---|---|
| P0-1 | Admin MFA gate on all admin routes; remove `/auth/admin-test`; paginate admin user list | FR-ADM-001, NFR-SEC-03, NFR-PERF-05 | `AdminMfaGuard` etc. in PR #31 | Merge/rebase; super-admin recovery; unpaginated `GET /admin/users` on main | owner decision on migration timestamp | #31 | `admin/*`, `auth.controller.ts`, migration dir | #31 e2e + route-guard matrix test | Without MFA no `/admin/*` route returns data |
| P0-2 | Canonical checkout schema and backend contract (D1/D2/D4, O-01/B-01) | FR-CUS-034, NFR-DB-02 | #36 schema (logical start), #35 backend (evidence) | Exact physical specification and Payment & Reservation contract not recovered; `Order` rename; `Payment`/`PaymentEvent`/`OrderReservation`/idempotency; reservation regression run | Owner approval | new branches per agent (D5) | `prisma/**` (Agent 2); `apps/api/src/orders/*`, `reservation.service.ts` (Agent 3) | existing inventory e2e + new checkout e2e | One canonical aggregate in schema; migration replay and CI green |
| P0-3 | Migration safety and Supabase reconciliation plan (documentation only) | NFR-DB-05 | CI runs deploy/status/drift on disposable DB | `_prisma_migrations` baseline plan, ordering rule | owner access | docs branch | `docs/*` | none (plan) | Written baseline procedure reviewed by owner |
| P0-4 | Global rate limiting, request IDs/error format, structured logs, HSTS | NFR-SEC-01/04, NFR-ERR-01, NFR-LOG-01 | per-feature limits | global throttler, error envelope, logger | – | new | `configure-app.ts`, filters | API tests per limit | SRS §12.10 limits enforced and tested |
| P0-5 | Replace in-process reservation timer with a durable job | NFR-REL-03/05, FR-SEL-014 | `setInterval` | job runner with retry | P0-2 | new | `reservation.service.ts` | job tests | Expiry within 2 min, once, multi-instance safe |
| P0-6 | Remove placeholder UI (homepage sample shops, dead `NotificationsPanel`) | NFR-LOC-01, FR-CUS-016 | live homepage in #37 | decide fate of panel | – | #37 | `app/page.tsx` | e2e | No fabricated data in production pages |

## P1 — core customer, seller, admin

| # | Workstream | SRS IDs | Existing | Missing | Depends on | PR / branch | Required tests | Acceptance |
|---|---|---|---|---|---|---|---|---|
| P1-1 | Checkout UI to contract + order history/detail + cancel | FR-CUS-034/006/035/036/037 | #35 UI (thin) | Full UI states, SRS contract notes, per-shop delivery, idempotent retry | P0-2 | #35 | Playwright at 360/1440; API e2e | Quote → place → persisted order; replay is idempotent |
| P1-2 | Cart delivery charges and delivery-aware search totals | FR-CUS-033/014, FR-SEL-028 | cart, delivery settings | server fee calculation in cart/search | #34 | new | unit+e2e | Totals match checkout quote |
| P1-3 | Seller order handling (list, accept/reject, status, COD collect) | FR-SEL-025/026/029/037 | COD routes in #35 | list/accept/reject/status, courier info | P1-1 | new | e2e | Seller moves order through statuses; stock fulfilled once |
| P1-4 | Admin taxonomy UI: categories then brands/attributes | FR-ADM-010/011 | APIs on main; UI branch `8e70e2e` unverified | rebase, verification, brand merge | – | `feat/fr-adm-010-category-management` | API e2e + Playwright | Used category cannot be hard-deleted; brand merge leaves no orphans |
| P1-5 | Admin sellers, suspension, dashboard, users | FR-ADM-002/004/005/006/008/025 | #31 | seller list/suspend, login history | P0-1 | #31 + new | e2e | Suspension revokes sessions and hides listings |
| P1-6 | Seller dashboard/sales | FR-SEL-031/032 | #38 | online metrics after orders | P1-1 | #38 | existing | Metrics reconcile with orders |
| P1-7 | Notifications module | FR-CUS-042, SEL-002/012 | none | model, API, UI, delivery states | – | new | e2e | One alert per threshold crossing |
| P1-8 | Seller profile/shop media, branches | FR-SEL-003/005 | basic profile | edit, media, branch CRUD | – | new | e2e | Profile edits persist; branch limits enforced |
| P1-9 | Search suggest, filters, product details completeness | FR-CUS-008–014 | search | `/search/suggest`, warranty/delivery on details | – | new | e2e | Accuracy benchmark ≥ SRS threshold |

## P2 — complete business workflows and integrations

| # | Workstream | SRS IDs | Missing | Depends on / blocker |
|---|---|---|---|---|
| P2-1 | Favorites, alerts, lists | FR-CUS-019/020/021/028, ADD-003 | all | notifications |
| P2-2 | Reviews and ratings, seller replies, moderation | FR-CUS-023/024/025, SEL-035, ADM-023/024 | all | delivered orders |
| P2-3 | Messaging (Socket.IO) | FR-CUS-029–032, SEL-030 | all | notifications |
| P2-4 | Returns, refunds, disputes | FR-CUS-040/041, SEL-027, ADD-010 | all | orders; refunds need gateway |
| P2-5 | Pre-orders, offers, promotions | FR-CUS-027, SEL-022/023/024 | all | – |
| P2-6 | Payments (SSLCommerz) | FR-CUS-038/039, ADM-016/018/019/020 | all | **owner: merchant sandbox credentials** |
| P2-7 | Subscriptions and plan limits | FR-SEL-036, ADM-013/014/015 | all | payments |
| P2-8 | Reports, expenses, imports, exports | FR-SEL-020/033/034 | all | orders |
| P2-9 | Account deletion/export | FR-CUS-007 | all | – |
| P2-10 | AI (guardrails first), voice, recommendations | FR-AI-001–019, CUS-011 | all | **owner: AI provider key** |

## P3 — performance, accessibility, analytics, hardening

| # | Workstream | SRS IDs | Required evidence |
|---|---|---|---|
| P3-1 | Load tests (k6) for read/search/write | NFR-PERF-01/02/03, SCAL-01/04 | p95 targets on seeded data |
| P3-2 | Accessibility (axe, screen reader, contrast, 200 % zoom) | NFR-ACC-01/02 | axe CI + manual report |
| P3-3 | Image derivatives and object storage/CDN | NFR-IMG-01/02, SCAL-03 | 320/800/1600 px WebP; signed URLs ≤ 10 min |
| P3-4 | Observability, alerts, backups/restore drills | NFR-MON-01, BCK-01/02/03, AVL-01 | alert drill, restore drill log |
| P3-5 | Coverage thresholds, module-boundary lint, secret scan, ZAP baseline | NFR-MNT-02/03, SEC-02/05 | CI gates |
| P3-6 | Admin charts, content, settings, groups, multi-branch, ads, loyalty, coupons, referrals | FR-ADM-003/009/021/022/026, ADD-005..009, SEL-037 | acceptance per FR |
| P3-7 | POS API, courier API (Won't Have v1) | FR-SEL-019, ADD-011/012 | deferred |

## Owner decisions recorded 19 December 2026

Resolved (Owner register, supersedes the 19 Dec note that named #35 canonical): `Checkout` → `Order` → `OrderItem` (D1), one order per `(checkoutId, shopId, branchId)` (D2), #36 is the sole logical migration start but not approved unchanged (D4), one Checkout-scoped Payment (O-01/B-01), four-agent ownership (D5). The 3-state checkout status and 12-state order machine are carried forward pending Owner confirmation. No PR for `56b0217`. Open: rename of #31 migration awaits approval after confirmation that no developer database applied it.

## Owner decisions and external blockers (do not proceed without)

1. Exact physical schema specification and Payment & Reservation contract (not recovered); PaymentEvent taxonomy, OrderReservation active-state rule and idempotency scope remain open.
2. Migration timestamp for PR #31 and the Supabase `_prisma_migrations` baseline procedure.
3. SSLCommerz merchant sandbox, SMS provider, AI provider key, map tile provider, production storage.
4. Confirmation of the 3-state checkout and 12-state order status sets (not restated in the D1–D18 register).
5. Whether to PR commit `56b0217` (password-recovery claim guard + email newline test) from a fresh branch.
