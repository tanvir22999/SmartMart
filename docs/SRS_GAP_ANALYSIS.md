# SmartMart SRS gap analysis

**Audit date:** 19 December 2026 · **Baseline:** `main` `6b2a893` · Companions: `docs/SRS_IMPLEMENTATION_STATUS.md` (authoritative per-requirement records), `docs/IMPLEMENTATION_ROADMAP.md`.

Counts below come from the same data as the status document: 136 FR, 56 NFR, 83 tables, 200 endpoints. Open-PR code is never counted as implemented on `main`.

## 1. Headline

- FR verified on `main`: **6/136 = 4.4%**; verified or partially verified: **36/136 = 26.5%**; any implementation: **45/136 = 33.1%**.
- Must-Have FR verified or partially verified: **36/88 = 40.9%**.
- 12 FR would gain (unverified) implementation if the open PRs merged: FR-CUS-006, FR-CUS-034, FR-CUS-035, FR-CUS-036, FR-CUS-037, FR-SEL-031, FR-SEL-032, FR-ADM-001, FR-ADM-002, FR-ADM-004, FR-ADM-005, FR-ADM-025.
- NFR: IN_PROGRESS 19, NOT_STARTED 31, PARTIALLY_VERIFIED 4, VERIFIED 2 (of 56).

## 2. Missing database requirements (no Prisma model on `main`)

50 of 83 SRS tables have no model on `main`; 4 of them exist only in open PRs.

**Only in PRs:** `mfa_secrets` → #31 AdminMfa, `checkouts` → #35 CustomerOrder; #36 Checkout, `orders` → #35 SellerOrder; #36 SellerOrder, `order_items` → #35 OrderItem; #36 OrderItem.

**Nowhere (46):** `shop_media`, `offers`, `offer_listings`, `stock_batches`, `expenses`, `order_status_history`, `delivery_information`, `pre_orders`, `payments`, `payment_events`, `transactions`, `refunds`, `return_requests`, `disputes`, `commission_rules`, `commissions`, `seller_payouts`, `subscription_plans`, `subscriptions`, `entitlement_overrides`, `favorite_lists`, `favorites`, `price_alerts`, `reviews`, `review_images`, `conversations`, `messages`, `user_blocks`, `notifications`, `notification_deliveries`, `push_subscriptions`, `complaints`, `complaint_evidence`, `moderation_actions`, `login_events`, `advertisements`, `coupons`, `coupon_redemptions`, `loyalty_entries`, `referrals`, `content_blocks`, `platform_settings`, `ai_pending_actions`, `ai_usage_logs`, `report_summaries`, `api_keys`.

Other schema findings:
1. **Duplicate order aggregate.** SRS §7.1 principle 4 says "checkouts groups orders, one per shop branch" (`checkouts` → `orders` → `order_items`). PR #35 models `CustomerOrder`/`SellerOrder`/`OrderItem`; PR #36 models `Checkout`/`SellerOrder`/`OrderItem`. Both claim migration timestamp `20261218210000` with different directory names, and both define `SellerOrder`, `OrderItem` and `SellerOrderStatus`; merging both fails. #36's naming matches the SRS more closely; #35 has the executable backend and tests. **RESOLVED by the Owner register (D1, D2, D4, O-01, B-01):** the canonical aggregate is `Checkout` → `Order` (`orders`) → `OrderItem` (`order_items`), with no `CustomerOrder` or `SellerOrder` model; one `Order` per distinct `(checkoutId, shopId, branchId)`; #36 is the sole logical migration starting point but is not approved unchanged; #35's migration must not enter the same lineage. This supersedes the earlier 19 Dec note that named #35 canonical. The 3-state checkout status and 12-state order machine remain earlier decisions pending Owner confirmation.
2. **Migration ordering.** PR #31's `20261218183000_admin_mfa_session_gate` sorts before main's already-merged `…190000`, `…200000`, `…203000`. Fresh databases apply it correctly (it only touches `User`/`UserSession`); databases that already applied later migrations see an out-of-order migration. Rename to a timestamp after `…203000` and before `…210000`.
3. **Supabase divergence.** Per the owner, the Supabase project has no `_prisma_migrations` table and five Supabase-style migration records. Production reconciliation is a documented owner action; nothing in this stage touched any database.
4. **Missing constraints/tables:** `order_status_history` appears in no PR; `login_events` is not modelled (`LoginAttempt` stores lockout counters only); `shop_media` has no model (listing media only); `stock_batches` (expiry) absent.
5. **Extensions with no SRS table:** `LoginAttempt`, `InventoryReservation`, `BranchDeliverySettings`. Keep, but record them in the SRS data model.
6. Verified positives: money columns are `Decimal`, no `Float`; `Inventory_quantities_valid` enforces `reserved <= onHand`.

## 3. Missing API requirements

Of 200 SRS endpoints: **42 exact on main**, **15 implemented with a different contract on main**, **15 only in open PRs**, **128 missing everywhere**.

Contract divergences to resolve (one canonical choice each, no duplicate endpoints): `/auth/otp/send|verify` vs `/auth/resend-otp|verify-otp`; `/me`, `/me/password`, `/me/sessions` vs `/auth/*` and `/customer/profile`; `/seller/branches/{id}/hours|delivery` vs `/seller/business/branches/:id/schedule|delivery-settings`; `/seller/offline-sales` vs `/seller/inventory/offline-sales`; `/checkouts[/quote]` vs PR #35 `POST /me/orders` (quote and placement share one route, distinguished by `confirmGrandTotal`); `/orders/{id}/cancel` vs `/me/orders/:id/seller-orders/:sid/cancel`; `/seller/dashboard` vs PR #38 `/seller/business/dashboard`. Recommendation: keep the existing routes (clients already use them) and add an "implemented contract" appendix to the SRS, unless the owner wants the SRS names.

Missing endpoints by SRS section:

- **8.4.1 Authentication and account** (2): `GET /me/data-export`, `POST /me/close-account`
- **8.4.10 Subscriptions and payments** (11): `GET /plans`, `GET /seller/subscription`, `POST /seller/subscription/checkout`, `POST /seller/subscription/cancel`, `GET /seller/payouts`, `POST /payments/{checkoutId}/retry`, `GET /me/payments`, `GET /payments/{id}/receipt`, `GET /refunds/{id}`, `POST /webhooks/sslcommerz/ipn`, `POST /payments/return/{result}`
- **8.4.11 AI** (14): `POST /ai/assistant/messages`, `POST /ai/search/parse`, `POST /ai/transcribe`, `POST /ai/search/image`, `POST /ai/reviews/summary`, `POST /ai/seller/product-draft`, `POST /ai/seller/actions`, `POST /ai/actions/{id}/confirm`, `DELETE /ai/actions/{id}`, `POST /ai/seller/document`, `POST /ai/seller/insights`, `POST /ai/seller/report`, `POST /ai/admin/summary`, `GET /me/ai-usage`
- **8.4.12 Administration** (32): `GET /admin/sellers`, `GET /admin/sellers/{id}`, `GET /admin/sellers/top`, `GET /admin/catalog/suggestions`, `POST /admin/catalog/suggestions/{id}/decision`, `POST /admin/listings/{id}/status`, `GET /admin/complaints`, `PATCH /admin/complaints/{id}`, `POST /admin/reviews/{id}/hide`, `GET /admin/conversations/{id}`, `POST /admin/disputes/{id}/resolve`, `POST /admin/plans`, `PATCH /admin/plans/{id}`, `GET /admin/subscriptions`, `POST /admin/sellers/{id}/overrides`, `GET /admin/payments`, `POST /admin/payments/{id}/reconcile`, `POST /admin/refunds`, `GET /admin/reports/finance`, `POST /admin/commission-rules`, `GET /admin/commission-rules`, `POST /admin/payouts/generate`, `POST /admin/payouts/{id}/status`, `GET /admin/content`, `PUT /admin/content/{key}`, `PATCH /admin/settings`, `POST /admin/announcements`, `POST /admin/ads/{id}/decision`, `PUT /admin/rewards`, `POST /admin/coupons`, `POST /admin/admins`, `GET /health`
- **8.4.3 Search, catalogue and shops** (5): `GET /search/suggest`, `GET /products/{id}/price-history`, `GET /shops/{id}/listings`, `GET /products/{id}/reviews`, `GET /shops/{id}/reviews`
- **8.4.4 Customer engagement** (15): `GET /me/favorites`, `POST /me/favorites`, `DELETE /me/favorites/{id}`, `GET /me/favorite-lists`, `POST /me/favorite-lists`, `PATCH /me/favorite-lists/{id}`, `DELETE /me/favorite-lists/{id}`, `POST /me/alerts`, `DELETE /me/alerts/{id}`, `POST /order-items/{id}/review`, `PATCH /reviews/{id}`, `POST /reports`, `GET /me/reports`, `GET /me/loyalty`, `GET /me/referral`
- **8.4.5 Cart, checkout and orders** (6): `POST /order-items/{id}/return`, `POST /returns/{id}/escalate`, `POST /disputes/{id}/evidence`, `POST /pre-orders`, `GET /me/pre-orders`, `POST /pre-orders/{id}/cancel`
- **8.4.6 Messaging and notifications** (11): `GET /conversations`, `POST /conversations`, `GET /conversations/{id}/messages`, `POST /conversations/{id}/messages`, `POST /conversations/{id}/read`, `POST /blocks`, `DELETE /blocks/{userId}`, `GET /notifications`, `POST /notifications/read`, `PATCH /me/notification-preferences`, `POST /me/push-subscriptions`
- **8.4.7 Seller: business and branches** (5): `PATCH /seller/business`, `GET /seller/branches`, `POST /seller/branches`, `PATCH /seller/branches/{id}`, `PATCH /seller/shop/theme`
- **8.4.8 Seller: products and inventory** (5): `POST /seller/catalog/suggestions`, `PUT /seller/listings/{id}/delivery`, `GET /seller/expiring`, `POST /seller/imports`, `POST /seller/imports/{id}/apply`
- **8.4.9 Seller: sales, offers, orders and reports** (22): `POST /seller/offers`, `PATCH /seller/offers/{id}`, `GET /seller/orders`, `POST /seller/orders/{id}/accept`, `POST /seller/orders/{id}/reject`, `POST /seller/orders/{id}/status`, `POST /seller/returns/{id}/decision`, `POST /seller/returns/{id}/received`, `POST /seller/pre-orders/{id}/status`, `GET /seller/customers`, `GET /seller/reports/{type}`, `POST /seller/reports/{type}/export`, `GET /seller/exports/{id}`, `POST /seller/expenses`, `GET /seller/expenses`, `POST /seller/reviews/{id}/reply`, `GET /seller/reviews`, `POST /seller/ads`, `POST /seller/api-keys`, `DELETE /seller/api-keys/{id}`, `POST /integrations/pos/sales`, `GET /integrations/pos/stock`

Security and authorization findings on `main` (re-verified from code):
- `GET /admin/users` returns every user, unpaginated, with only role protection — no MFA gate (violates NFR-PERF-05 and SRS FR-ADM-001 acceptance).
- All `/admin/*` routes and `GET /auth/admin-test` are reachable with a plain ADMIN token until PR #31 merges.
- No global rate limiter; per-feature limits only (login, OTP, password recovery). SRS §12.10 limits are not fully implemented.
- No request ID or standard error code format (NFR-ERR-01) and no structured logging with redaction (NFR-LOG-01).
- No HSTS header from the API (NFR-SEC-01); CSP, nosniff, frame and referrer headers exist.
- Reservation expiry uses an in-process `setInterval`; with more than one API instance it runs repeatedly and is not a durable job queue (NFR-REL-03/05).
- File storage is local-disk only; no object storage or CDN (NFR-SCAL-03, NFR-IMG-02).

## 4. Missing frontend pages and interactions

See status document section 10. Summary: no checkout, order, wishlist, review, messaging, notification, seller-order/report/subscription, admin login/MFA/dashboard/users/sellers/categories/brands/plans/payments/complaints/settings/audit pages on `main`. Static content on `main`: homepage sample shops. Dead component: `NotificationsPanel`. The admin verification queue is mounted inside `/onboarding` rather than an admin route.

## 5. Open-PR findings (state B, not counted on main)

| PR | Key finding |
|---|---|
| #31 | 46 files; CI success on the latest of eight runs; migration order risk; description lists cart/delivery work already on main; shares `messages/*.json` and `SiteHeader.tsx` with #38. |
| #35 | Non-canonical checkout implementation (`CustomerOrder`/`SellerOrder`, nullable `branchId`); CI failing (test typing); rewrites `reservation.service.ts` and auto-cancels orders on reservation expiry, which is not an approved policy; evidence only, not the approved design; checkout UI is 158 lines and unaudited. |
| #36 | Sole logical schema/migration starting point (D4), not approved unchanged: `SellerOrder` must become `Order`, `Payment`/`PaymentEvent`/`OrderReservation`/idempotency are absent, and ownership constraints are not database-enforced. Do not apply it together with #35's migration. |
| #37 | Web-only; CI failure is an API e2e 409 unrelated to its diff — rerun, then investigate if it recurs. |
| #38 | Clean; online-order metrics unavailable until #35. |

## 6. Implementation dependency graph (from SRS preconditions and workflows)

```
FR-CUS-001/002 (identity) ──► every protected page (CUS-003/004/005, SEL-001, ADM-001)
FR-SEL-001 ──► FR-SEL-002 ──► FR-ADM-007 (approval) ──► public shop/listings (FR-SEL-006..009 ──► FR-CUS-008..018)
FR-ADM-010/011 (taxonomy) ──► FR-SEL-006/009 ──► product discovery
FR-SEL-010..014 (inventory, reservations) ──► FR-CUS-033 (cart) ──► FR-CUS-034 (checkout)
FR-SEL-028 (delivery) + FR-CUS-005 (addresses) ──► FR-CUS-034 ──► FR-CUS-006/035/036/037 (orders, tracking, cancel, COD)
FR-CUS-034 ──► FR-SEL-025/026/029 (seller order handling) ──► FR-SEL-031/032 (dashboard, reports) ──► FR-ADM-009/017
FR-CUS-035 (delivered) ──► FR-CUS-023/024 (reviews) ──► FR-SEL-035, FR-AI-006, FR-ADM-024
FR-CUS-040 (returns) ──► FR-SEL-027, FR-ADD-010 ──► FR-CUS-041 (refunds) ──► FR-ADM-016/020
Notifications (FR-CUS-042) ──► SEL-002 status mail, SEL-012 low-stock, CUS-021/028 alerts
Messaging (CUS-029) ──► CUS-030/031/032, SEL-030, ADM-024
Payments (FR-CUS-038, external gateway) ──► CUS-039, ADM-016/018/019/020, SEL-036, ADM-013/014/015
AI guardrails (FR-AI-019) ──► all other FR-AI-*
FR-ADM-001 (MFA) ──► every other FR-ADM-* route
```

## 7. Evidence and limitations

- Static audit only: no migration, test suite or application was run in Stage 2; CI results are those recorded in earlier documents plus open-PR head checks queried live.
- Statuses rely on test names, not on executing them. A named test is evidence of intent, not proof that its assertions cover every acceptance clause.
- GraphQL access is blocked, so review threads were not enumerated (review-comment counts were zero).
- Diagrams were counted by caption only.
- Endpoint equivalence mapping (EQUIVALENT_*) is a reviewer judgement and is listed explicitly in the status document.

## 8. Owner decisions recorded 19 December 2026

1. **Order granularity:** per shop branch (SRS §7.1 and §7.4, `orders.branch_id NOT NULL`). FR-CUS-034 text says "per shop"; the inconsistency is documented in the FR-CUS-034 record and resolved in favour of §7.1/§7.4.
2. **Parent status:** 3-state checkout status; the canonical `Order` keeps the exact 12 SRS states with enforced transitions (earlier decision, pending Owner confirmation).
3. **PR #31 migration:** not renamed. Evidence of where it has been applied is below; approval is required before any rename.
4. **Commit `56b0217`:** no PR; the optional email OTP test is deferred.
5. **Ownership (D5, four-agent scheme):** Agent 1 customer frontend; Agent 2 Prisma schema, migrations, constraints, RLS and grants; Agent 3 NestJS APIs, transactions and reservation/Business-Branch backend rules (D14/D15); Agent 4 seller/admin frontend and QA. One editor per path; cross-boundary changes need coordination and Owner approval.

### Evidence: has #31's migration (`20261218183000_admin_mfa_session_gate`) been applied anywhere?

| Place | Evidence | Applied? |
|---|---|---|
| Shared Supabase project `SmartMart` (only project in the account) | 5 migration records, 11 public tables, no `AdminMfa` table | **No** |
| Sandbox PostgreSQL (5 disposable databases) | no `AdminMfa` table, no `_prisma_migrations` table | **No** |
| GitHub Actions | `migrate deploy` runs only on ephemeral CI databases | not persistent |
| Hosted API/staging | no deployment config in the repo; earlier Vercel audit found `API_INTERNAL_URL` empty in Production and unset in Preview | none found |
| Developers' own machines | cannot be inspected from here | **unknown, owner/agents must confirm** |
