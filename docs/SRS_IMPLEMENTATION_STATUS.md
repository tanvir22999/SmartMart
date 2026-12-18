# SmartMart SRS implementation status

**Source:** SmartMart Software Requirements Specification v1.0 (12 December 2026)  
**Review date:** 18 December 2026  
**Reviewed branch:** `main` at `81994b5eaeadebcafc4b42e9884072719401a532`; PR #33 is merged. Admin MFA/dashboard is developed in open draft PR #31.
**Purpose:** Evidence-based implementation status. This document deliberately does not claim that the full SRS is complete.

## Recent implementation and active PR verification

- **PR #32 — FR-CUS-016 nearby-shop multi-pin map:** [merged](https://github.com/tanvir22999/SmartMart/pull/32) as `46edf0c48b558a30ee47312d7936e221a4204946`. [GitHub Actions run #367 / 50299431938](https://github.com/tanvir22999/SmartMart/actions/runs/50299431938) — **SUCCESS** on code commit `8b9af31e9572c5ac4be30cb94bbba92dbc99c525`; API/Web typechecks, test typecheck, lint, unit tests, API E2E, disposable DB migration checks, Playwright browser E2E and production builds passed. Production map tile URL/attribution and staging verification remain.
- **PR #33 — FR-CUS-033 shopping cart:** [merged](https://github.com/tanvir22999/SmartMart/pull/33) to current `main` at `81994b5eaeadebcafc4b42e9884072719401a532`. [GitHub Actions run 50299987003](https://github.com/tanvir22999/SmartMart/actions/runs/50299987003) — **SUCCESS** on commit `ce84f1a9b43deb448120f0572b90622fc40863ee`. Cart remains **PARTIAL** because delivery charges, final payable totals and checkout depend on FR-SEL-028 / FR-CUS-034.
- **PR #31 — FR-ADM-001 / FR-ADM-002 administrator MFA and dashboard:** open draft PR [#31](https://github.com/tanvir22999/SmartMart/pull/31), branch `feature/fr-adm-001-admin-mfa-dashboard`, synchronized with current `main` in merge commit `a40dab890409fedfc644ee895571b0cf5272b3f6`. Adds the TOTP/recovery/session-gate and current-model dashboard foundations. The sync enabled RLS/revoked client-role grants on `AdminMfa`, preserved Cart/CustomerAddress schema and navigation, and added active-seller activity regression coverage. Pre-sync CI `50299136142` passed; post-sync run `50308010308` was in progress at last check. FR-ADM-001 and FR-ADM-002 remain **PARTIAL**.
- **Deployment check:** current PR #31 head has a successful Vercel Preview status context, but production API integration remains unverified: Vercel Production `API_INTERNAL_URL` was audited as empty and Preview has no API origin. A real staging/production NestJS origin and API-host `ADMIN_MFA_ENCRYPTION_KEY` remain external configuration dependencies.

The SRS lists 136 functional requirements across Customer, Seller, Administrator, AI and Additional modules. Priorities are 88 Must Have, 32 Should Have, 14 Could Have and 2 Won't. The roadmap has seven phases; Release 1 targets Must Have work across Phases 1–3 with COD, and later releases add AI, payment and wider admin/production capabilities.

## Status definitions

- **VERIFIED:** implementation is merged to `main`, and the associated CI checks/tests for the merged feature passed.
- **PARTIAL:** useful implementation exists, but at least one required acceptance criterion, UI, data source or workflow remains incomplete.
- **NOT IMPLEMENTED:** no usable end-to-end implementation is present.
- **BLOCKED / EXTERNAL:** the code path exists or is planned, but provider credentials, merchant approval or production infrastructure is required.

## Merged milestones and CI evidence

| PR | Merged result | Verification |
|---|---|---|
| #22 — branch hours and nearby shop discovery | `357b0eaa8afef79c1ea5b2dd6dd5d853a996c078` | [CI run 50281849987](https://github.com/tanvir22999/SmartMart/actions/runs/50281849987) — schema/migrations, typechecks, lint, unit tests, API E2E, browser E2E and API/Web builds passed. |
| #23 — responsive bilingual UI and admin product review | `9858b3bfb864dc09595c280904923425d2650af8` | [CI run 50284304037](https://github.com/tanvir22999/SmartMart/actions/runs/50284304037) — all required integration checks and both production builds passed. |
| #24 — customer profile and verified contact changes | `eef2bc635e3492df582ae6a5cc78c62ab06a236b` | [CI run 50284993082](https://github.com/tanvir22999/SmartMart/actions/runs/50284993082) — full CI passed before merge. |
| #26 — customer profile shell integration | `b97d761d1ad30660e557a6651a0ad0f54a13a40f` | [CI run 50286208341](https://github.com/tanvir22999/SmartMart/actions/runs/50286208341) — integration checks passed. |
| #27 — public-schema RLS lockdown | `290bafa4444e9a552ffd13c48c1d8383f6d9cea2` | [CI run 50286440944](https://github.com/tanvir22999/SmartMart/actions/runs/50286440944) — integration checks passed; Supabase empty-project lockdown was separately verified. |
| #28 — listing media foundation (FR-SEL-008) | `db2c59214b0d83bfcecb9e0f6c4fd314609e6dee` | [CI run 50290165121](https://github.com/tanvir22999/SmartMart/actions/runs/50290165121) — final PR head passed; an earlier head failed because a seller-listing test fixture omitted the now-required `media` array, then the fixture was aligned before merge. |
| #29 — legacy listing media UI fallback | `152a2ad131d4c2171fe1085f12f53e108006fc19` | [CI run 50293977169](https://github.com/tanvir22999/SmartMart/actions/runs/50293977169) — API/Web typechecks, lint, unit tests, API/browser E2E and both production builds passed. Vercel preview was rate-limited by the free-tier deployment quota. |
| #30 — customer delivery addresses (FR-CUS-005) | `7e9b1ec3a7fd7c9a8283d3732f75a7a3491960f1` | [CI run 50296674824](https://github.com/tanvir22999/SmartMart/actions/runs/50296674824) — PostGIS migration, Prisma drift, typecheck, lint, API/Web unit and E2E tests, and both production builds passed. |
| #32 — nearby-shop multi-pin map (FR-CUS-016) | `46edf0c48b558a30ee47312d7936e221a4204946` | [CI run 50299431938](https://github.com/tanvir22999/SmartMart/actions/runs/50299431938) — all checks, including both Leaflet browser tests and API/Web production builds, passed. |
| #33 — persistent server-priced cart (FR-CUS-033) | `81994b5eaeadebcafc4b42e9884072719401a532` | [CI run 50299987003](https://github.com/tanvir22999/SmartMart/actions/runs/50299987003) — migrations, typechecks, lint, unit tests, API E2E, browser E2E and production builds passed. Delivery charges and checkout remain partial. |

PR #26 integrates the already-merged customer profile screen into the shared responsive marketplace shell and removes a nested `main` landmark.

## Customer requirements

| Requirement | Status | Evidence and remaining work |
|---|---|---|
| FR-CUS-001 — registration and OTP | **PARTIAL** | Registration, hashed OTP storage, expiry, verification, resend cooldown/rate limits and email delivery status exist. Production SMS is still `NOT_CONFIGURED`; email provider/domain secrets must be configured in the deployment environment. |
| FR-CUS-002 — sign-in, sign-out and sessions | **VERIFIED** | Access/refresh token flow, HttpOnly refresh cookie, rotating refresh token, session-backed guard, revocation and security tests are present. |
| FR-CUS-003 — password recovery and account security | **PARTIAL** | Password change, reset, session list/revocation and email OTP flow exist. SMS recovery and live provider delivery still depend on external configuration. |
| FR-CUS-004 — customer profile and picture | **VERIFIED** | `GET/PATCH /customer/profile`, name/language update, private JPEG/PNG/WebP avatar upload (5 MB), server-side metadata stripping, owner checks, short-lived signed avatar URL, audit log, verified email/phone change requests and OTP confirmation are merged. Current contact remains active until the new value is verified. Phone change cannot complete in production until SMS is configured. |
| FR-CUS-005 — delivery addresses | **PARTIAL** | Customer-owned address CRUD, Bangladesh phone validation, optional PostGIS location, a 10-address cap, exactly-one-default transaction/DB invariant, audit events, soft deletion, and a bilingual account UI are included. Historical order snapshots depend on future checkout/order tables (FR-CUS-034); interactive map drop-pin selection is not yet included. |
| FR-CUS-006 — order and purchase history | **NOT IMPLEMENTED** | Customer order history and pagination remain to be built. |
| FR-CUS-008 — product search | **PARTIAL** | Search, bilingual normalization/synonyms, category/brand filtering and pagination exist. A complete spelling-suggestion/notify-me experience and the SRS bilingual accuracy benchmark remain. |
| FR-CUS-009 — Bangla and English search | **PARTIAL** | Bangla/English normalization and synonym handling exist; the SRS 100-pair accuracy acceptance set has not been measured. |
| FR-CUS-010 — filtering and sorting | **PARTIAL** | Price/category/brand/condition/stock and distance-based filters exist. Rating/review and delivery filters await their underlying data/workflows. |
| FR-CUS-012 — product details | **PARTIAL** | Product and offer details plus the seller-provided image/video-link gallery exist. Specifications, warranty and delivery information remain incomplete. |
| FR-CUS-013 — product comparison | **PARTIAL** | Comparison and product-identity validation exist. Complete side-by-side media/specification coverage and all missing-data states remain. |
| FR-CUS-014 — best-option highlights | **PARTIAL** | Cheapest/nearest and weighted offer ranking are available where data supports them. Delivery-inclusive lowest-total and best-rated labels remain unavailable until real delivery charges and review data exist. |
| FR-CUS-015 — current or manual location | **PARTIAL** | Browser geolocation and manual latitude/longitude are supported. District/area selector, map-point picking and saved-location preferences remain. |
| FR-CUS-016 — nearby shops on map and list | **PARTIAL** | Existing radius/geodesic API and list are reused. This change adds a Leaflet map with one keyboard-accessible numbered marker per returned branch, marker-to-shop selection, a selected-shop panel, configurable tile URL/attribution, and automatic return to the working list if the map library or tiles fail. The existing API continues to enforce radius filtering and supplies the approximate distance. Production tile-provider configuration and staging verification remain deployment prerequisites. |
| FR-CUS-017 — public shop page, hours and directions | **VERIFIED** | Public shop page, weekly schedule, temporary closure windows, Bangladesh-time open/closed logic (including overnight hours), delivery availability and directions are implemented and covered by CI. |
| FR-CUS-018 — nearest affordable shop | **PARTIAL** | API supports distance-aware offer ranking, a configurable distance weight (default ৳10/km), maximum-price and maximum-distance limits, and preorder fallback. A complete customer map/pin explanation and all acceptance UX remain. |
| FR-CUS-019–032 — favorites, reviews, messaging and customer protection | **NOT IMPLEMENTED / PARTIAL** | These customer journeys remain incomplete and need their own requirement-level implementation and acceptance evidence. Cart and checkout are tracked separately below. |
| FR-CUS-033 — shopping cart | **PARTIAL — PR #33** | Customer-owned persistent cart, branch-specific listing entries, shop-grouped server-calculated item subtotals, guest device cart and sign-in merge, quantity/remove, live price/availability comparison, acknowledgement, and unavailable/ineligible state are implemented with unit coverage. Cart does not reserve stock. No delivery-fee configuration exists yet, so delivery charge and final payable total are explicitly null and checkout stays disabled; full SRS acceptance is not met. |
| FR-CUS-034 — multi-shop checkout and place order | **NOT IMPLEMENTED** | Depends on delivery-charge rules and checkout/order snapshots, per-shop delivery/payment selection, atomic stock reservation, idempotency and separate seller sub-orders. |
| FR-CUS-035 onward — order tracking, COD, returns and after-sales | **NOT IMPLEMENTED / PARTIAL** | Requires the checkout/order aggregate and related payment, fulfillment, dispute and notification workflows. |

## Seller requirements

| Requirement | Status | Evidence and remaining work |
|---|---|---|
| FR-SEL-001 — business registration | **VERIFIED** | Seller business/shop/primary-branch registration, validation and PostgreSQL E2E coverage exist. |
| FR-SEL-002 — business verification | **PARTIAL** | Private document upload, content-based MIME validation, review, resubmission and audit flows exist. Production managed object storage, key management/rotation and provider configuration remain deployment work. |
| FR-SEL-003 — business profile and media | **PARTIAL** | Seller/business profile foundation exists; complete public media management and all profile acceptance criteria remain. |
| FR-SEL-004 — branch hours and closures | **VERIFIED** | Seven-day opening schedule, temporary closure periods, delivery availability and seller management UI are implemented. Bangladesh timezone conversion/display and API tests are included. |
| FR-SEL-006/007 — product listing creation and lifecycle | **PARTIAL** | Seller listing creation/edit/activation/deactivation/archive and category-defined attributes exist. Full warranty/return/delivery entry and remaining acceptance states are incomplete. |
| FR-SEL-008 — product images and videos | **PARTIAL** | Up to 8 owned JPEG/PNG/WebP images, required alt text, ordering, one cover image, removal, approved YouTube/Vimeo links, public-visibility gating and customer/seller galleries are merged and covered by CI. Required generated thumbnail sizes are still missing; video-file upload is a Could Have follow-up. |
| FR-SEL-009 — category attributes and brand | **PARTIAL** | Category-defined product/variant attributes and brand selection exist; seller brand suggestions and full admin merge/approval workflow remain. |
| FR-SEL-010–013 — stock changes, write-offs, low-stock alerts and movement history | **VERIFIED** | Inventory adjustments, write-offs, thresholds/alerts and append-only stock movement history have API/UI and database integrity coverage. |
| FR-SEL-014 — reservation and oversell prevention | **PARTIAL** | Reservation and stock-integrity foundations exist; SRS-scale 100-way concurrency/expiry acceptance evidence remains. |
| FR-SEL-015 — offline sale | **VERIFIED** | Seller can record offline sales with stable idempotency reference and stock movement. |
| FR-SEL-016 — sales records and history | **VERIFIED** | Seller screen shows paginated offline-sales history, product/date filters, completed/voided counts and server-reconciled amounts. |
| FR-SEL-017 — void/correct offline sale | **VERIFIED** | Reasoned void flow, time-window guard, audit/history behavior and regression tests are included. |
| FR-SEL-018 — unified online/offline synchronization | **PARTIAL** | Offline inventory and sales are implemented; the full online order lifecycle and mixed concurrent online/offline reconciliation still need acceptance tests. |
| FR-SEL-028 — delivery settings | **NOT IMPLEMENTED** | Per-branch home delivery, pickup/local/courier methods, delivery areas and fees, free-delivery threshold, product exceptions and estimated times are needed to calculate cart delivery charges and snapshot them at checkout. |
| FR-SEL-020 onwards — import, promotions, profit/expense and advanced reports | **PARTIAL / NOT IMPLEMENTED** | Initial sales history and stock views exist; full import preview, expense/profit reporting and promotion workflows remain. |

## Administrator and shared UI

| Area | Status | Evidence and remaining work |
|---|---|---|
| Admin business-verification queue | **VERIFIED** | Review, decisions, reasons/MORE_INFO, protected document access and audit trail exist. |
| Admin product proposal review queue | **VERIFIED** | Shared admin UI and approve/reject queue are merged with role-protected endpoints and CI coverage. |
| Admin MFA and dashboard foundation | **PARTIAL — PR #31 open draft** | Administrator-only password login, TOTP enrolment/verification, encrypted secret storage, replay protection, one-time recovery hashes, lockout, MFA session gate, 30-minute idle timeout and available customer/seller/catalogue metrics are implemented on the PR branch. Super Admin identity-verified reset, session-management UI, account suspension/reactivation, complaints/disputes, finance/subscriptions, reports and advanced operational metrics remain. Backend runtime secrets/API URL and deployed-flow verification are not complete. |
| Account suspension/reactivation | **NOT IMPLEMENTED** | Reasoned suspension/reactivation and session revocation workflow remain. |
| Responsive bilingual UI foundation | **PARTIAL** | Shared responsive header, search/navigation variants, primitives, accessible focus/skip links and Bangla/English labels are merged. Remaining screens still need full SRS review for mobile bottom navigation, every-state coverage and consistent shared component usage. |
| Nearby-shop multi-pin map | **PARTIAL — implementation in this branch** | Leaflet renders all nearby branches as numbered pins; selecting a pin exposes the shop details, and a failed map falls back to the list. A production tile provider and attribution still need environment configuration and staging verification. |

## Security, storage and production readiness

| Area | Status | Remaining work |
|---|---|---|
| Private avatar/verification uploads | **PARTIAL** | Ownership checks, private signed links, `Cache-Control: private, no-store`, content-based MIME validation, metadata removal and expiry cleanup exist. Production object storage/provider and backup/recovery configuration remain. |
| Image metadata stripping | **VERIFIED** | JPEG EXIF/IPTC/comments, PNG EXIF/text/time chunks and WebP EXIF/XMP metadata are removed server-side; WebP RIFF/feature flags are validated and tested. |
| Email/SMS delivery | **BLOCKED / EXTERNAL** | Configure email provider/domain secrets and a production SMS provider; verify actual delivery and failure/retry behavior. |
| Online payment and subscription | **NOT IMPLEMENTED / EXTERNAL** | Merchant approval, gateway credentials, webhook signature/idempotency and reconciliation are required. |
| AI assistant, voice sales and AI inventory | **NOT IMPLEMENTED / EXTERNAL** | AI modules and provider credentials are not integrated. |
| Production operations | **NOT VERIFIED** | Managed storage, key rotation, production secrets/API URL, backup/restore drills, load/p95 tests, uptime monitoring and recovery acceptance remain. |

## Overall completion statement

**The full SRS is not complete.** PR #32's multi-pin map and PR #33's server-priced cart foundation are merged and GitHub-CI tested; production tile-provider configuration remains external, and the cart still has no delivery-charge total or checkout. PR #31 adds the administrator TOTP/session-gate and basic dashboard foundation but remains an open draft pending post-sync CI and backend API secret/origin configuration. FR-SEL-028 delivery settings, FR-CUS-034 checkout/order snapshots/reservations, order history/tracking/COD, returns, reviews, messaging, account suspension, advanced admin workflows, AI, payments and production operations remain. Supabase migration reconciliation is also blocked by a divergent five-entry Supabase history, no Prisma migration history table and missing PostGIS/pg_trgm extensions. Release 1 is not complete until all Must Have acceptance criteria for Phases 1–3 are implemented and verified.

Do not count a feature as complete solely because a route or component exists. The acceptance criteria and test/production evidence must also pass.
