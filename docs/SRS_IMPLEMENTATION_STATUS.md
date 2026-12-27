# SmartMart SRS implementation status and traceability

**Source:** `docs/SmartMart_Software_Requirements_Specification_SRS.pdf` (SRS v1.0, 12 December 2026)
**Audit date:** 19 December 2026 (Stage 2 forensic audit)
**Baseline:** `main` at `6b2a893`. Open draft PRs inspected separately: #31, #35, #36, #37, #38. Unverified branch commit `8e70e2e` (FR-ADM-010 UI) is **not** counted.
**Companion documents:** `docs/SRS_GAP_ANALYSIS.md`, `docs/IMPLEMENTATION_ROADMAP.md`.

> This audit reads code, schema, tests and recorded CI results. It did not run the application, migrations or test suites in Stage 2 (the sandbox cannot run Prisma migrate commands and no database was touched). Statuses therefore rest on named tests and on CI results recorded earlier; anything else is stated as unverified.

## 1. Verified SRS statistics

| Item | SRS claim | Verified from the PDF text | Method |
|---|---|---|---|
| Pages | 151 | **151** (PDF; page footers read "of 150" because the cover is unnumbered) | `pdfinfo` |
| Chapters | 17 | **17** (chapters 1–17, chapter 13 is testing) | heading scan |
| Functional requirements | 136 | **136** unique IDs, all with a full record (description, workflow, business rules, acceptance criteria): CUS 42, SEL 37, ADM 26, AI 19, ADD 12 | regex + record parse |
| Non-functional requirements | 56 | **56** unique IDs in 17 groups | table parse |
| Database tables | 83 | **83** entities in section 7.3 (section 7.4 gives column detail) | table parse |
| API endpoints | 200 | **200** unique method+path rows in section 8.4 | table parse |
| Diagrams | 19 | **19** figures (2.1; 6.1–6.8; 7.1–7.6; 9.1; 11.1; 14.1; 15.1) | caption scan |
| Traceability statements | 287 | **287** unique `P-nnn` rows (134 distinct test-case IDs `TC-…`) | regex |
| FR priorities | – | Must 88, Should 32, Could 14, Won't 2 | parse |
| FR phases | – | 1:34, 2:18, 3:35, 4:15, 5:12, 6:19, 7:3 (phase:count) | parse |

Limitations: text extraction was used throughout; diagrams (figures) were counted by caption and not visually inspected. Endpoint rows whose path wraps onto a second line were repaired by hand (nine rows).

## 2. Status definitions

| Status | Meaning (applied in this document) |
|---|---|
| VERIFIED | Implemented on `main` and every acceptance-criterion clause has a named automated test, with merged-PR CI evidence. |
| PARTIALLY_VERIFIED | Substantial implementation on `main` with some tests, but at least one acceptance clause, business rule or workflow lacks implementation or a named test. |
| IN_PROGRESS | Partial implementation exists on `main` without enough test evidence to call it partially verified. |
| IMPLEMENTED_NOT_VERIFIED | Implemented only in an open PR or unmerged branch (never used for `main`); CI/acceptance not yet passing or not merged. |
| NOT_STARTED | No usable implementation on `main` (open-PR work is listed separately). |
| BLOCKED_EXTERNAL_DEPENDENCY | First required step is an external service or credential (payment gateway, courier). |
| NEEDS_OWNER_DECISION | A product/architecture decision by the repository owner is needed before work can continue. |

Implementation-state taxonomy used throughout: **A** verified on main · **B** only in an open PR · **C** only in an unmerged branch (`8e70e2e` is C, not counted) · **D** partially implemented · **E** not implemented · **F** blocked by external infrastructure · **G** cannot verify from available evidence. The "main" column never includes open-PR code.

## 3. Coverage summary (denominators and formulas)

All figures are computed from the 136 FR records below. Percent = count ÷ denominator.

| Measure | Formula | Result |
|---|---|---|
| FR verified on `main` | VERIFIED ÷ 136 | **6/136 = 4.4%** |
| FR verified or partially verified on `main` | (VERIFIED + PARTIALLY_VERIFIED) ÷ 136 | **36/136 = 26.5%** |
| FR with any implementation on `main` | all statuses except NOT_STARTED / BLOCKED ÷ 136 | **45/136 = 33.1%** |
| Must-Have FR verified or partially verified on `main` | ÷ 88 Must-Have | **36/88 = 40.9%** (fully VERIFIED: 6/88 = 6.8%) |
| FR whose state improves if all open PRs merged | NOT_STARTED/IN_PROGRESS rows whose PR column records new or partial implementation ÷ 136 | **12/136 = 8.8%** (CUS-006, CUS-034, CUS-035, CUS-036, CUS-037, SEL-031, SEL-032, ADM-001, ADM-002, ADM-004, ADM-005, ADM-025) — none of these is verified yet |
| NFR verified ÷ 56 | VERIFIED ÷ 56 | **2/56 = 3.6%** |
| NFR verified or partially verified ÷ 56 | | **6/56 = 10.7%** |
| Tables with a Prisma model on `main` | ÷ 83 | **33/83 = 39.8%** (+4 only in PRs) |
| Endpoints matching the SRS path on `main` | EXACT_MAIN ÷ 200 | **42/200 = 21.0%** |
| Endpoints implemented with a different contract on `main` | EQUIVALENT_MAIN ÷ 200 | 15/200 = 7.5% |
| Endpoints only in open PRs (exact or equivalent) | ÷ 200 | 15/200 = 7.5% |
| Endpoints with no implementation anywhere | MISSING ÷ 200 | **128/200 = 64.0%** |

FR status counts on `main`: BLOCKED_EXTERNAL_DEPENDENCY 4, IN_PROGRESS 9, NOT_STARTED 87, PARTIALLY_VERIFIED 30, VERIFIED 6.
NFR status counts: IN_PROGRESS 19, NOT_STARTED 31, PARTIALLY_VERIFIED 4, VERIFIED 2.

The full SRS is **not** complete. Code that exists in a PR is never counted as implemented on `main`.

## 4. Evidence base
### Merged milestones and recorded CI evidence (carried forward, run IDs not re-fetched in Stage 2)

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
| #33 — server-priced persistent cart (FR-CUS-033) | Merged | [CI run 50299987003](https://github.com/tanvir22999/SmartMart/actions/runs/50299987003) — full integration CI passed. Delivery-charge integration is still pending. |
| #34 — seller branch delivery settings (FR-SEL-028) | `d8d1346ac82bd5fe23a0e23aaadf1ba9bbccf437` | [CI run 50311119631](https://github.com/tanvir22999/SmartMart/actions/runs/50311119631) — migrations/schema drift, typechecks, lint, unit/E2E, Playwright and API/Web production builds passed. Checkout pricing/snapshot criteria remain partial. |

PR #26 integrates the already-merged customer profile screen into the shared responsive marketplace shell and removes a nested `main` landmark.

### Open PR head state queried in Stage 2 (REST API, 19 Dec 2026)

| PR | Head | Draft | CI check "Typecheck, lint, tests, builds and disposable DB" |
|---|---|---|---|
| #31 admin MFA/dashboard | `9c001b0` | yes | success |
| #35 multi-shop checkout/COD | `f659306` | yes | **failure** — `test/orders.e2e-spec.ts(246,12)` TS2531 |
| #36 checkout schema | `b6f40d3` | yes | success (schema only) |
| #37 homepage | `3e4b16c` | yes | **failure** — `catalogue.e2e-spec.ts:338` expected 201 got 409 (PR changes no API code) |
| #38 seller dashboard | `28cf823` | yes | success |

Vercel preview failures on all PRs are quota errors (`api-deployments-free-per-day`) and are not code failures. No Actions runs exist for `main` itself.

## 5. Requirement summary table (136 FR)

| ID | Title | Pri | Ph | Main status | Open PRs / branch |
|---|---|---|---|---|---|
| FR-CUS-001 | Customer registration | M | 1 | PARTIALLY_VERIFIED | – |
| FR-CUS-002 | Sign in, sign out and sessions | M | 1 | PARTIALLY_VERIFIED | #31 removes /auth/admin-test |
| FR-CUS-003 | Password change, recovery and account security | M | 1 | PARTIALLY_VERIFIED | – |
| FR-CUS-004 | Customer profile and picture | M | 1 | PARTIALLY_VERIFIED | – |
| FR-CUS-005 | Delivery addresses | M | 3 | PARTIALLY_VERIFIED | – |
| FR-CUS-006 | Order and purchase history | M | 3 | NOT_STARTED | #35: IMPLEMENTED_NOT_VERIFIED (CI failing) |
| FR-CUS-007 | Account deletion and data export [Added] | S | 5 | NOT_STARTED | – |
| FR-CUS-008 | Product search | M | 1 | PARTIALLY_VERIFIED | #37 homepage search submits to /search (CI failing) |
| FR-CUS-009 | Bangla and English search | M | 1 | PARTIALLY_VERIFIED | – |
| FR-CUS-010 | Filter and sort results | M | 1 | PARTIALLY_VERIFIED | – |
| FR-CUS-011 | AI shopping assistant entry | S | 4 | NOT_STARTED | – |
| FR-CUS-012 | Product details page | M | 1 | PARTIALLY_VERIFIED | – |
| FR-CUS-013 | Compare the same product across shops | M | 1 | PARTIALLY_VERIFIED | – |
| FR-CUS-014 | Best-option highlights and total cost | M | 1 | PARTIALLY_VERIFIED | – |
| FR-CUS-015 | Choose current or manual location | M | 1 | PARTIALLY_VERIFIED | #37 homepage location prompt |
| FR-CUS-016 | Nearby shops on list and map | M | 1 | PARTIALLY_VERIFIED | #37: homepage nearby (CI failing) |
| FR-CUS-017 | Public shop page, hours and directions | M | 1 | VERIFIED | – |
| FR-CUS-018 | Find the nearest affordable shop with a product | M | 1 | PARTIALLY_VERIFIED | – |
| FR-CUS-019 | Favorite products and shops | M | 3 | NOT_STARTED | – |
| FR-CUS-020 | Multiple favorite lists | S | 3 | NOT_STARTED | – |
| FR-CUS-021 | Favorite alerts and offers | S | 3 | NOT_STARTED | – |
| FR-CUS-022 | Quality and verification information | M | 1 | IN_PROGRESS | – |
| FR-CUS-023 | Submit verified-purchase review | M | 3 | NOT_STARTED | – |
| FR-CUS-024 | Read reviews and ratings | M | 3 | NOT_STARTED | – |
| FR-CUS-025 | Report product, seller or review | M | 3 | NOT_STARTED | – |
| FR-CUS-026 | Availability status | M | 2 | PARTIALLY_VERIFIED | – |
| FR-CUS-027 | Request a pre-order | S | 3 | NOT_STARTED | – |
| FR-CUS-028 | Notify me when available | S | 3 | NOT_STARTED | – |
| FR-CUS-029 | Real-time messaging | M | 3 | NOT_STARTED | – |
| FR-CUS-030 | Images in chat | S | 3 | NOT_STARTED | – |
| FR-CUS-031 | Presence, unread and message alerts | S | 3 | NOT_STARTED | – |
| FR-CUS-032 | Block and report in chat | M | 3 | NOT_STARTED | – |
| FR-CUS-033 | Shopping cart | M | 3 | PARTIALLY_VERIFIED | – |
| FR-CUS-034 | Multi-shop checkout and place order | M | 3 | NOT_STARTED | BLOCKED — canonical schema not approved (D1/D4). #35 (non-canonical `CustomerOrder`/`SellerOrder`, CI failing) and #36 (schema only, `SellerOrder`) are evidence, not the approved design |
| FR-CUS-035 | Order tracking | M | 3 | NOT_STARTED | #35: partial (status on order detail) |
| FR-CUS-036 | Cancel an order [Added] | M | 3 | NOT_STARTED | #35: IMPLEMENTED_NOT_VERIFIED (customer cancel + reservation release) |
| FR-CUS-037 | Cash on Delivery | M | 3 | NOT_STARTED | #35: IMPLEMENTED_NOT_VERIFIED (COD opt-in, collection, summary) |
| FR-CUS-038 | Online payment | M | 5 | BLOCKED_EXTERNAL_DEPENDENCY | – |
| FR-CUS-039 | Receipts and transaction history | M | 5 | NOT_STARTED | – |
| FR-CUS-040 | Return request | M | 3 | NOT_STARTED | – |
| FR-CUS-041 | Refund tracking | M | 5 | BLOCKED_EXTERNAL_DEPENDENCY | – |
| FR-CUS-042 | Notifications and preferences | M | 3 | NOT_STARTED | – |
| FR-SEL-001 | Business registration | M | 1 | VERIFIED | – |
| FR-SEL-002 | Business verification submission | M | 1 | PARTIALLY_VERIFIED | – |
| FR-SEL-003 | Business profile and media | M | 1 | IN_PROGRESS | – |
| FR-SEL-004 | Location, hours, closure and delivery availability | M | 1 | PARTIALLY_VERIFIED | – |
| FR-SEL-005 | Create and manage shop branches | S | 6 | NOT_STARTED | – |
| FR-SEL-006 | Create a product listing | M | 1 | PARTIALLY_VERIFIED | – |
| FR-SEL-007 | Edit, activate, deactivate and delete listings | M | 1 | PARTIALLY_VERIFIED | – |
| FR-SEL-008 | Product images and videos | M | 1 | PARTIALLY_VERIFIED | – |
| FR-SEL-009 | Assign categories and brand | M | 1 | PARTIALLY_VERIFIED | – |
| FR-SEL-010 | Add stock and adjust quantity | M | 2 | VERIFIED | – |
| FR-SEL-011 | Remove damaged or expired stock | M | 2 | VERIFIED | – |
| FR-SEL-012 | Stock views and low-stock alerts | M | 2 | PARTIALLY_VERIFIED | – |
| FR-SEL-013 | Stock movement history | M | 2 | PARTIALLY_VERIFIED | – |
| FR-SEL-014 | Automatic reservation and overselling prevention | M | 2 | PARTIALLY_VERIFIED | #35 rewrites reservation.service.ts (+127/-84): regression risk |
| FR-SEL-015 | Record offline sale manually | M | 2 | VERIFIED | – |
| FR-SEL-016 | Sales records and history | M | 2 | PARTIALLY_VERIFIED | #38: sales history page (CI green) |
| FR-SEL-017 | Void or correct an offline sale [Added] | M | 2 | VERIFIED | – |
| FR-SEL-018 | Unified online and offline synchronisation | M | 2 | IN_PROGRESS | – |
| FR-SEL-019 | POS integration API | C | 7 | NOT_STARTED | – |
| FR-SEL-020 | Import products and stock from a file | S | 2 | NOT_STARTED | – |
| FR-SEL-021 | Regular and discounted prices | M | 2 | PARTIALLY_VERIFIED | – |
| FR-SEL-022 | Promotional offers | S | 3 | NOT_STARTED | – |
| FR-SEL-023 | Configure pre-order and made-to-order | S | 3 | NOT_STARTED | – |
| FR-SEL-024 | Process pre-orders | S | 3 | NOT_STARTED | – |
| FR-SEL-025 | View, accept or reject new orders | M | 3 | NOT_STARTED | #35: only COD summary/collection routes; no list/accept/reject |
| FR-SEL-026 | Prepare orders, update status and cancel | M | 3 | NOT_STARTED | – |
| FR-SEL-027 | Manage returns and refunds | M | 3 | NOT_STARTED | – |
| FR-SEL-028 | Delivery settings | M | 3 | PARTIALLY_VERIFIED | #35 adds cashOnDeliveryEnabled to DTO |
| FR-SEL-029 | Add delivery and courier information | M | 3 | NOT_STARTED | – |
| FR-SEL-030 | Customer communication and customer list | M | 3 | NOT_STARTED | – |
| FR-SEL-031 | Business dashboard | M | 2 | NOT_STARTED | #38: IMPLEMENTED_NOT_VERIFIED (CI green; online-order metrics unavailable) |
| FR-SEL-032 | Sales and financial reports | M | 2 | NOT_STARTED | #38: partial (30-day offline sales only) |
| FR-SEL-033 | Expenses and estimated profit | M | 2 | NOT_STARTED | – |
| FR-SEL-034 | Download reports | S | 2 | NOT_STARTED | – |
| FR-SEL-035 | Respond to reviews and report abuse | S | 3 | NOT_STARTED | – |
| FR-SEL-036 | Subscription: view, upgrade and renew | M | 5 | BLOCKED_EXTERNAL_DEPENDENCY | – |
| FR-SEL-037 | Shop customisation | C | 6 | NOT_STARTED | – |
| FR-ADM-001 | Secure admin sign-in | M | 1 | NOT_STARTED | #31: IMPLEMENTED_NOT_VERIFIED (CI success on 9c001b0; super-admin recovery missing) |
| FR-ADM-002 | Admin dashboard counts | M | 1 | NOT_STARTED | #31: IMPLEMENTED_NOT_VERIFIED (partial metrics; unavailable ones labelled) |
| FR-ADM-003 | Dashboard charts | S | 6 | NOT_STARTED | – |
| FR-ADM-004 | View and search customers | M | 1 | IN_PROGRESS | #31: IMPLEMENTED_NOT_VERIFIED (customer search, detail, activity UI) |
| FR-ADM-005 | Restrict customer accounts and handle reports | M | 1 | NOT_STARTED | #31: IMPLEMENTED_NOT_VERIFIED (PATCH /admin/users/:id/status) |
| FR-ADM-006 | View and manage sellers | M | 1 | NOT_STARTED | – |
| FR-ADM-007 | Verify businesses | M | 1 | PARTIALLY_VERIFIED | – |
| FR-ADM-008 | Suspend or reactivate sellers | M | 1 | NOT_STARTED | #31: PATCH status may cover users (not sellers specifically) |
| FR-ADM-009 | Top-performing sellers | C | 6 | NOT_STARTED | – |
| FR-ADM-010 | Manage categories and subcategories | M | 1 | PARTIALLY_VERIFIED | branch 8e70e2e (UI; NOT counted) |
| FR-ADM-011 | Manage brands and attributes | M | 1 | IN_PROGRESS | – |
| FR-ADM-012 | Product moderation and platform rules | M | 3 | IN_PROGRESS | – |
| FR-ADM-013 | Manage subscription plans | M | 5 | NOT_STARTED | – |
| FR-ADM-014 | Enforce listing and plan limits | M | 2 | NOT_STARTED | – |
| FR-ADM-015 | Subscription history and special offers | S | 5 | NOT_STARTED | – |
| FR-ADM-016 | Payment oversight | M | 5 | BLOCKED_EXTERNAL_DEPENDENCY | – |
| FR-ADM-017 | Financial reports | M | 5 | NOT_STARTED | – |
| FR-ADM-018 | Configure commissions | M | 5 | NOT_STARTED | – |
| FR-ADM-019 | Calculate commissions automatically | M | 5 | NOT_STARTED | – |
| FR-ADM-020 | Seller payouts and settlement records | M | 5 | NOT_STARTED | – |
| FR-ADM-021 | Website content management | S | 6 | NOT_STARTED | – |
| FR-ADM-022 | Platform settings, maintenance and announcements | S | 6 | NOT_STARTED | – |
| FR-ADM-023 | Complaints handling | M | 3 | NOT_STARTED | – |
| FR-ADM-024 | Moderation and fraud investigation | M | 3 | NOT_STARTED | – |
| FR-ADM-025 | Audit logs and login history | M | 1 | IN_PROGRESS | #31: IMPLEMENTED_NOT_VERIFIED (GET /admin/audit-logs UI) |
| FR-ADM-026 | Admin groups and permissions | S | 6 | NOT_STARTED | – |
| FR-AI-001 | Natural-language product search | M | 4 | NOT_STARTED | – |
| FR-AI-002 | Voice search | S | 4 | NOT_STARTED | – |
| FR-AI-003 | Image-assisted product search | C | 4 | NOT_STARTED | – |
| FR-AI-004 | Recommendations by requirement and budget | S | 4 | NOT_STARTED | – |
| FR-AI-005 | Compare and explain specifications | S | 4 | NOT_STARTED | – |
| FR-AI-006 | Review summaries | C | 4 | NOT_STARTED | – |
| FR-AI-007 | Order-related questions | S | 4 | NOT_STARTED | – |
| FR-AI-008 | AI product creation from image | S | 4 | NOT_STARTED | – |
| FR-AI-009 | Extract information from labels | C | 4 | NOT_STARTED | – |
| FR-AI-010 | Voice-based sales entry | M | 4 | NOT_STARTED | – |
| FR-AI-011 | AI inventory update by text or voice | M | 4 | NOT_STARTED | – |
| FR-AI-012 | Stock updates from documents | C | 4 | NOT_STARTED | – |
| FR-AI-013 | Business insights and low-stock prediction | S | 6 | NOT_STARTED | – |
| FR-AI-014 | Generate business reports from a request | C | 6 | NOT_STARTED | – |
| FR-AI-015 | Platform summaries and business trends | C | 6 | NOT_STARTED | – |
| FR-AI-016 | Suspicious activity, fake product and review assistance | S | 6 | NOT_STARTED | – |
| FR-AI-017 | Complaint categorisation | C | 6 | NOT_STARTED | – |
| FR-AI-018 | AI product matching assistance | S | 4 | NOT_STARTED | – |
| FR-AI-019 | AI safety, usage limits and logging [Added] | M | 4 | NOT_STARTED | – |
| FR-ADD-001 | Smart product matching | M | 1 | IN_PROGRESS | – |
| FR-ADD-002 | Product price history and trends | S | 6 | IN_PROGRESS | – |
| FR-ADD-003 | Target price alerts | S | 6 | NOT_STARTED | – |
| FR-ADD-004 | Expiry management | S | 2 | NOT_STARTED | – |
| FR-ADD-005 | Multi-branch operations | S | 6 | NOT_STARTED | – |
| FR-ADD-006 | Promotions and advertising | C | 6 | NOT_STARTED | – |
| FR-ADD-007 | Loyalty points and membership | C | 6 | NOT_STARTED | – |
| FR-ADD-008 | Coupons and promotional codes | C | 6 | NOT_STARTED | – |
| FR-ADD-009 | Referral rewards | C | 6 | NOT_STARTED | – |
| FR-ADD-010 | Return dispute escalation and resolution | M | 3 | NOT_STARTED | – |
| FR-ADD-011 | Courier API integration | W | 7 | NOT_STARTED | – |
| FR-ADD-012 | Languages beyond Bangla and English | W | 7 | NOT_STARTED | – |

## 6. Functional requirement records

Each record gives the SRS wording (faithful extract), acceptance criteria and the evidence. "Unit"/"E2E" name real test files or cases found on `main` (or on the stated PR). `–` means none exists.


### 6.1 Customer module

#### FR-CUS-001 — Customer registration
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Create a customer account with name, email, Bangladeshi mobile number and password.
- **Acceptance criteria:** A valid form creates exactly one account; the password is stored only as an Argon2id hash; an unverified phone cannot place an order.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** components/auth/AuthForms.tsx; onboarding page
- **Backend:** auth/auth.service.ts, email-otp.service.ts, password-policy
- **API:** POST /auth/register, POST /auth/verify-otp, POST /auth/resend-otp (SRS: /auth/otp/send, /auth/otp/verify)
- **Prisma model/table:** User, UserRole, VerificationCode, ConsentRecord, LoginAttempt
- **Migration:** 20261213183858_init_identity; 20261213184359_add_age_confirmation_consent; 20261214065844_add_login_attempt_tracking; 20261217170000_otp_target_rate_limit_index
- **Unit tests:** auth/auth.service.spec.ts (common-password rejection, 6-digit OTP, resend cooldown/hourly cap, activation rules); password-policy.spec.ts
- **Integration/E2E tests:** none for registration against PostgreSQL (only unit tests with mocked Prisma); web onboarding-flows.test.tsx
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** No PostgreSQL e2e proving "exactly one account" and Argon2id-only storage; production SMS not configured (email OTP only); "unverified phone cannot place an order" is enforced only in PR #35 checkout.
- **Dependencies:** External SMS provider; checkout (FR-CUS-034)
- **Next action:** Add registration e2e; configure SMS provider (owner action).

#### FR-CUS-002 — Sign in, sign out and sessions
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Sign in with email or phone and password, keep the session securely and sign out.
- **Acceptance criteria:** A revoked or reused refresh token is rejected and its token family revoked; error text does not reveal whether an account exists.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** #31 removes /auth/admin-test
- **Frontend:** lib/api-client.ts, token store, AuthForms
- **Backend:** auth/auth.service.ts, auth.guard.ts, roles.guard.ts, refresh-cookie.ts
- **API:** POST /auth/login, /auth/refresh, /auth/logout, GET /auth/me, GET/DELETE /auth/sessions[/:id] (SRS: /me/sessions)
- **Prisma model/table:** UserSession, LoginAttempt
- **Migration:** 20261213183858_init_identity; 20261214065844_add_login_attempt_tracking
- **Unit tests:** auth.service.spec.ts (rotated-token reuse revokes session; lockout; logout); refresh-cookie.spec.ts; login-attempt.service.spec.ts
- **Integration/E2E tests:** test/refresh-cookie.e2e-spec.ts (rotation/HttpOnly cookie); password-recovery.e2e-spec.ts (session list/revoke)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** Reuse-detection and non-enumerating login error are unit-tested only (no DB e2e); SRS names the token family (family_id) — implementation revokes the session row. Access 15 min / refresh 30 d configured via JWT_ACCESS_TTL=900 / JWT_REFRESH_TTL=2592000 in .env.example.
- **Dependencies:** -
- **Next action:** Add e2e for reuse-detection and uniform login error.

#### FR-CUS-003 — Password change, recovery and account security
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Change password, reset a forgotten password and review active sessions.
- **Acceptance criteria:** A used reset token fails; a security notification is sent after every password change.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** components/auth/PasswordRecovery.tsx; /forgot-password; /account/security
- **Backend:** auth/password.service.ts; email-otp.service.ts
- **API:** POST /auth/password/forgot|reset|change, GET/DELETE /auth/sessions (SRS: PATCH /me/password)
- **Prisma model/table:** VerificationCode(PASSWORD_RESET), UserSession, AuditLog
- **Migration:** existing identity migrations (no schema change)
- **Unit tests:** email-otp.service.spec.ts is NOT on main (commit 56b0217 unmerged)
- **Integration/E2E tests:** test/password-recovery.e2e-spec.ts (hash-only 15-min code, 60 s cooldown, 5 guesses, concurrency, session revocation); web password-recovery.test.tsx; e2e/password-recovery.spec.ts
- **CI evidence:** PR #17 merged af3d091; CI success on f9ead68 (run id not recorded)
- **Missing implementation:** SMS recovery needs a provider; main lacks the extra single-use claim guard and email line-break unit test from branch commit 56b0217 (not merged, not counted).
- **Dependencies:** External email/SMS provider
- **Next action:** Decide on PR for 56b0217; configure providers.

#### FR-CUS-004 — Customer profile and picture
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** View and update name, email, phone, language preference and profile picture.
- **Acceptance criteria:** Saved values persist after sign-in on another device; a disguised non-image file is rejected.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** components/customer/CustomerProfile.tsx; /account/profile
- **Backend:** customer/customer.service.ts; uploads/*
- **API:** GET/PATCH /customer/profile, POST /customer/profile/contact-change, uploads avatar routes (SRS: GET/PATCH /me)
- **Prisma model/table:** CustomerProfile, StoredFile, VerificationCode
- **Migration:** 20261218170000_add_customer_profile_contacts_and_avatar
- **Unit tests:** customer.service.spec.ts; uploads/file-type.spec.ts; strip-image-metadata.spec.ts; uploads.service.spec.ts
- **Integration/E2E tests:** web customer-profile.test.tsx; business-verification e2e covers upload ownership/content checks
- **CI evidence:** PR #24 run 50284993082
- **Missing implementation:** No named test for "values persist after sign-in on another device"; profile e2e against PostgreSQL absent.
- **Dependencies:** -
- **Next action:** Add cross-session persistence test.

#### FR-CUS-005 — Delivery addresses
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Keep several delivery addresses with a default and an optional map pin.
- **Acceptance criteria:** Exactly one default exists when any address exists; historical orders keep the original address.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** components/customer/CustomerAddresses.tsx; /account/addresses
- **Backend:** customer/customer-addresses.controller.ts
- **API:** GET/POST /me/addresses, PATCH/DELETE /me/addresses/:id
- **Prisma model/table:** CustomerAddress (+PostGIS point)
- **Migration:** 20261218190000_add_customer_addresses
- **Unit tests:** customer-addresses.service.spec.ts
- **Integration/E2E tests:** web customer-addresses.test.tsx
- **CI evidence:** PR #30 run 50296674824
- **Missing implementation:** Historical order snapshots need checkout (PR #35 snapshots addresses); no API e2e file for addresses.
- **Dependencies:** FR-CUS-034
- **Next action:** Verify snapshot immutability once the canonical checkout stores address snapshots.

#### FR-CUS-006 — Order and purchase history
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** List past orders with status, shop, items, amounts and receipts.
- **Acceptance criteria:** Requesting another customer's order ID returns 404; 100 orders paginate 20 per page.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** #35: IMPLEMENTED_NOT_VERIFIED (CI failing)
- **Frontend:** #35: account/orders pages, CustomerOrders.tsx (86 lines)
- **Backend:** #35: orders/orders.controller.ts
- **API:** #35: GET /me/orders, GET /me/orders/:id (SRS: GET /me/orders, GET /orders/{id})
- **Prisma model/table:** #35: CustomerOrder, SellerOrder, OrderItem
- **Migration:** #35: 20261218210000_multi_shop_checkout_orders
- **Unit tests:** #35: orders.service.spec.ts
- **Integration/E2E tests:** #35: test/orders.e2e-spec.ts (typecheck failure at line 246)
- **CI evidence:** #35 head f659306: FAIL (TS2531)
- **Missing implementation:** Not on main. Reorder and pagination acceptance unverified.
- **Dependencies:** FR-CUS-034
- **Next action:** Build order history on the canonical `Order` API (Agent 1/Agent 3), then audit the UI against the SRS.

#### FR-CUS-007 — Account deletion and data export [Added]
- **Priority / phase:** Should Have · Phase 5
- **SRS description:** Let a user download their personal data and request account closure.
- **Acceptance criteria:** A closed account cannot sign in; past orders remain consistent with anonymised identity.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET /me/data-export, POST /me/close-account
- **Prisma model/table:** users.deleted_at, audit_logs
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** Order retention rules
- **Next action:** Phase 5.

#### FR-CUS-008 — Product search
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Search by product name, category, subcategory, brand, model and description.
- **Acceptance criteria:** A query for an existing name, brand or category returns it; inactive or unverified listings never appear; p95 within NFR-PERF-02.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** #37 homepage search submits to /search (CI failing)
- **Frontend:** components/catalogue/SearchPage.tsx; /search
- **Backend:** catalogue/public-catalogue.service.ts, search-query.ts
- **API:** GET /search/products (SRS: GET /search/products ✔)
- **Prisma model/table:** Product, ProductVariant, Listing, Synonym
- **Migration:** 20261216130000_add_catalogue (pg_trgm)
- **Unit tests:** catalogue.spec.ts (normalisation, synonyms)
- **Integration/E2E tests:** catalogue.e2e-spec.ts (English/Bangla/synonym/typo, parameter validation, price/stock filters); web catalogue-flows.test.tsx; e2e/catalogue.spec.ts
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** GET /search/suggest (autocomplete) absent; spelling suggestion and notify-me absent; no accuracy benchmark.
- **Dependencies:** -
- **Next action:** Implement /search/suggest.

#### FR-CUS-009 — Bangla and English search
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Accept queries in Bangla, English and common romanised Bangla.
- **Acceptance criteria:** For a test set of 100 bilingual query pairs, at least 85% return the same top product (validate).
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** SearchPage
- **Backend:** search-query.ts
- **API:** GET /search/products
- **Prisma model/table:** Synonym
- **Migration:** 20261216130000_add_catalogue
- **Unit tests:** catalogue.spec.ts
- **Integration/E2E tests:** catalogue.e2e-spec.ts (Bangla, synonym, typo)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** SRS acceptance set (100 query pairs) not measured.
- **Dependencies:** -
- **Next action:** Build the benchmark set.

#### FR-CUS-010 — Filter and sort results
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Filter by price, distance, availability, rating, condition, brand, category and delivery; sort by price, distance, rating or relevance.
- **Acceptance criteria:** Every returned item satisfies each filter; sort order is correct across pages; a shared URL reproduces the view.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** SearchPage filters
- **Backend:** public-catalogue.service.ts
- **API:** GET /search/products
- **Prisma model/table:** Listing, Inventory
- **Migration:** 20261216130000_add_catalogue
- **Unit tests:** -
- **Integration/E2E tests:** catalogue.e2e-spec.ts (price, inStock, ranking labels)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** Rating and delivery filters absent (no review/delivery data).
- **Dependencies:** FR-CUS-024; delivery-charge integration
- **Next action:** -

#### FR-CUS-011 — AI shopping assistant entry
- **Priority / phase:** Should Have · Phase 4
- **SRS description:** A chat panel where the customer asks for products by text or voice and receives results backed by database records.
- **Acceptance criteria:** Every price, stock status and rating shown comes from a tool result, not from generated text.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /ai/assistant/messages
- **Prisma model/table:** ai_usage_logs
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** AI provider key; FR-AI-019
- **Next action:** Phase 4.

#### FR-CUS-012 — Product details page
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Show description, specifications, images, optional videos, condition, warranty, return policy, delivery information and the shops selling it.
- **Acceptance criteria:** Values match the seller's saved data; images load lazily with alternative text.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** components/catalogue/ProductPage.tsx; /products/[id]
- **Backend:** public-catalogue.service.ts; listings media
- **API:** GET /products/:id, GET /products/:id/offers
- **Prisma model/table:** Product, ProductVariant, Listing, ListingMedia
- **Migration:** 20261216130000_add_catalogue; 20261218180000_add_listing_media
- **Unit tests:** listings-media.spec.ts
- **Integration/E2E tests:** catalogue.e2e-spec.ts; web catalogue-flows.test.tsx
- **CI evidence:** PR #28 run 50290165121
- **Missing implementation:** Reviews, warranty and delivery information absent; GET /products/{id}/price-history, /reviews absent.
- **Dependencies:** FR-CUS-024; FR-SEL-028 integration
- **Next action:** -

#### FR-CUS-013 — Compare the same product across shops
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Side-by-side comparison of listings for equivalent variants: name, image, brand, model, specifications, shop, location, distance, price, discount, availability, condition, warranty, return policy, delivery availability, charge, time, rating.
- **Acceptance criteria:** Different storage size or condition is not presented as the same product; all listed attributes appear or show "Not stated".
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** ComparePage.tsx; /compare
- **Backend:** public-catalogue.service.ts
- **API:** POST /compare
- **Prisma model/table:** Listing
- **Migration:** 20261216130000_add_catalogue
- **Unit tests:** -
- **Integration/E2E tests:** catalogue.e2e-spec.ts (2–4 listings, rejects other counts, differing-product flags)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** Full side-by-side specification/media coverage not shown by tests.
- **Dependencies:** -
- **Next action:** -

#### FR-CUS-014 — Best-option highlights and total cost
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Mark the cheapest, nearest, best rated, lowest total cost and fastest delivery offers.
- **Acceptance criteria:** For the source example (৳1,000+50 at 1 km, ৳950+30 at 4 km, ৳1,100 out of stock at 2 km) Shop B is cheapest and lowest total (৳980), Shop A is nearest, and Shop C receives no label.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** SearchPage, ProductPage badges
- **Backend:** catalogue/highlights.ts
- **API:** GET /products/:id/offers
- **Prisma model/table:** Listing
- **Migration:** 20261216130000_add_catalogue
- **Unit tests:** catalogue.spec.ts (labels, ties, unknown delivery charge, 3-review rule)
- **Integration/E2E tests:** catalogue.e2e-spec.ts
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** Lowest-total needs real delivery charges (PR #34 settings exist; not integrated); best-rated needs reviews.
- **Dependencies:** FR-SEL-028 integration; FR-CUS-024
- **Next action:** -

#### FR-CUS-015 — Choose current or manual location
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Use device location or select a district, area or map point.
- **Acceptance criteria:** Changing location updates distances; the site works fully without granting permission.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** #37 homepage location prompt
- **Frontend:** NearbyShopsPage.tsx
- **Backend:** catalogue/geo.ts
- **API:** GET /shops/nearby
- **Prisma model/table:** ShopBranch
- **Migration:** 20261216130000_add_catalogue
- **Unit tests:** catalogue.spec.ts (distance within 3%)
- **Integration/E2E tests:** nearby-shops.test.tsx
- **CI evidence:** PR #32 run 50299431938
- **Missing implementation:** District/area selector, map-point picking, saved location absent.
- **Dependencies:** -
- **Next action:** -

#### FR-CUS-016 — Nearby shops on list and map
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Show shops near the origin on an interactive map and list with distance, address and contact, filtered by radius or area.
- **Acceptance criteria:** Distances are within 1% of reference calculations; no shop outside the radius appears.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** #37: homepage nearby (CI failing)
- **Frontend:** NearbyShopsMap.tsx, NearbyShopsPage.tsx; /shops/nearby
- **Backend:** public-catalogue.service.ts
- **API:** GET /shops/nearby
- **Prisma model/table:** ShopBranch
- **Migration:** 20261218110000_add_branch_hours_and_closures
- **Unit tests:** nearby-shops.test.tsx
- **Integration/E2E tests:** e2e/nearby-shops-map.spec.ts; catalogue.e2e-spec.ts (radius)
- **CI evidence:** PR #32 run 50299431938; PR #22
- **Missing implementation:** Production tile provider/attribution needs configuration.
- **Dependencies:** External map tiles
- **Next action:** -

#### FR-CUS-017 — Public shop page, hours and directions
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Show shop profile, logo, photos, address, contact, opening hours, open or closed status, rating, products and a directions link.
- **Acceptance criteria:** Open/closed status is correct at boundary times, including hours that pass midnight.
- **Status on main:** **VERIFIED** · **Open PRs/branch:** -
- **Frontend:** PublicShopPage.tsx; /shops/[slug]
- **Backend:** catalogue/branch-hours.ts
- **API:** GET /shops/:slug (SRS: GET /shops/{id})
- **Prisma model/table:** ShopBranch, BranchOpeningHour, BranchClosure
- **Migration:** 20261218110000_add_branch_hours_and_closures
- **Unit tests:** branch-hours.spec.ts (Asia/Dhaka, closing boundary, closures, overnight, no schedule)
- **Integration/E2E tests:** catalogue.e2e-spec.ts (nearby shops with Dhaka status)
- **CI evidence:** PR #22 run 50281849987
- **Missing implementation:** GET /shops/{id}/listings and /reviews absent (other FRs).
- **Dependencies:** -
- **Next action:** -

#### FR-CUS-018 — Find the nearest affordable shop with a product
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** For a chosen product, rank shops that have it in stock by a balance of price and distance.
- **Acceptance criteria:** Results contain only in-stock listings within limits; ranking is reproducible from the stated formula.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** SearchPage
- **Backend:** public-catalogue.service.ts
- **API:** GET /products/:id/offers
- **Prisma model/table:** Listing, ShopBranch
- **Migration:** 20261216130000_add_catalogue
- **Unit tests:** -
- **Integration/E2E tests:** catalogue.e2e-spec.ts (price+৳10/km ranking, limits, preorder fallback)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** Map/pin explanation UX; configurable weight via admin settings absent.
- **Dependencies:** FR-ADM-022
- **Next action:** -

#### FR-CUS-019 — Favorite products and shops
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Add and remove favorite products and shops and view saved products with current prices and selling shops.
- **Acceptance criteria:** Displayed prices equal current listing prices.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET/POST /me/favorites, DELETE /me/favorites/{id}
- **Prisma model/table:** favorites, favorite_lists
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** Auth (done)
- **Next action:** Phase 3.

#### FR-CUS-020 — Multiple favorite lists
- **Priority / phase:** Should Have · Phase 3
- **SRS description:** Create, rename and delete named lists and move products between them.
- **Acceptance criteria:** A product can be in several lists but once in each.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** /me/favorite-lists (4 endpoints)
- **Prisma model/table:** favorite_lists
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** FR-CUS-019
- **Next action:** Phase 3.

#### FR-CUS-021 — Favorite alerts and offers
- **Priority / phase:** Should Have · Phase 3
- **SRS description:** Alert when a favorite becomes available or cheaper, and about offers from favorite shops.
- **Acceptance criteria:** A price drop creates one in-app notification within 15 minutes; none after opt-out.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /me/alerts, DELETE /me/alerts/{id}
- **Prisma model/table:** price_alerts, notifications
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** FR-CUS-042, FR-CUS-019
- **Next action:** Phase 3.

#### FR-CUS-022 — Quality and verification information
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Show shop verification badge, condition, warranty, return policy, authenticity evidence status and ratings.
- **Acceptance criteria:** Badges appear only for records with the matching approved status.
- **Status on main:** **IN_PROGRESS** · **Open PRs/branch:** -
- **Frontend:** SearchPage shows verified shop counts
- **Backend:** catalogue service
- **API:** GET /search/products
- **Prisma model/table:** BusinessVerification
- **Migration:** 20261214140000_add_business_verification
- **Unit tests:** -
- **Integration/E2E tests:** -
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** No verified badge on shop/product pages confirmed by tests; seller rating/response data absent (needs reviews). Evidence limited to a verified-shop count string in SearchPage.
- **Dependencies:** FR-CUS-024
- **Next action:** Audit shop page; add acceptance test.

#### FR-CUS-023 — Submit verified-purchase review
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Rate 1 to 5 stars, write a review, upload pictures and describe the experience for a delivered or picked-up item; give seller service feedback.
- **Acceptance criteria:** A non-purchaser receives 403; rating averages update correctly.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /order-items/{id}/review, PATCH /reviews/{id}
- **Prisma model/table:** reviews, review_images
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** Delivered orders (FR-CUS-034/035)
- **Next action:** After checkout.

#### FR-CUS-024 — Read reviews and ratings
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Read product and shop reviews, filter by stars or pictures and see seller replies.
- **Acceptance criteria:** Average and count match visible reviews.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET /products/{id}/reviews, GET /shops/{id}/reviews
- **Prisma model/table:** reviews
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** FR-CUS-023
- **Next action:** After FR-CUS-023.

#### FR-CUS-025 — Report product, seller or review
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Report fake, damaged, misleading or abusive content with reason and evidence.
- **Acceptance criteria:** The report appears in the admin queue within 1 minute and its status is visible to the reporter.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /reports, GET /me/reports
- **Prisma model/table:** complaints, complaint_evidence
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** FR-ADM-023
- **Next action:** Phase 3.

#### FR-CUS-026 — Availability status
- **Priority / phase:** Must Have · Phase 2
- **SRS description:** Show In Stock, Low Stock, Out of Stock, Pre-Order Available, Made to Order or Temporarily Unavailable.
- **Acceptance criteria:** Status changes within 5 seconds of a stock change.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** SearchPage/ProductPage stock state
- **Backend:** public-catalogue.service.ts
- **API:** GET /products/:id/offers
- **Prisma model/table:** Inventory
- **Migration:** 20261216130000_add_catalogue
- **Unit tests:** -
- **Integration/E2E tests:** catalogue.e2e-spec.ts (inStock true/false)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** Back-in-stock / "notify me" absent; reserved-stock accounting visible only with checkout.
- **Dependencies:** FR-CUS-028
- **Next action:** -

#### FR-CUS-027 — Request a pre-order
- **Priority / phase:** Should Have · Phase 3
- **SRS description:** Request a pre-order or made-to-order item and see expected date, preparation time, minimum quantity and advance required.
- **Acceptance criteria:** Quantity below minimum is rejected; the customer sees the expected date before committing.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /pre-orders, GET /me/pre-orders, POST /pre-orders/{id}/cancel
- **Prisma model/table:** pre_orders
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Search returns preorder options but no pre-order entity or flow exists.
- **Dependencies:** FR-SEL-023
- **Next action:** Phase 3.

#### FR-CUS-028 — Notify me when available
- **Priority / phase:** Should Have · Phase 3
- **SRS description:** Subscribe to availability of an out-of-stock product and contact the seller.
- **Acceptance criteria:** Restocking sends exactly one notification per subscriber.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /me/alerts
- **Prisma model/table:** price_alerts, notifications
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** FR-CUS-042
- **Next action:** Phase 3.

#### FR-CUS-029 — Real-time messaging
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Exchange messages about details, availability, quality, delivery and, where the listing is negotiable, price; keep history; support many parallel conversations and order-linked threads.
- **Acceptance criteria:** Delivery p95 under 2 seconds when online; reload shows the same history in order.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** SRS §8.3 Socket.IO events; /conversations*, /blocks
- **Prisma model/table:** conversations, messages, user_blocks
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No messaging module or Socket.IO gateway exists.
- **Dependencies:** Socket.IO gateway; notifications
- **Next action:** Phase 3.

#### FR-CUS-030 — Images in chat
- **Priority / phase:** Should Have · Phase 3
- **SRS description:** Send product images in a conversation.
- **Acceptance criteria:** A non-participant cannot open the image URL after expiry.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** SRS §8.3 Socket.IO events; /conversations*, /blocks
- **Prisma model/table:** conversations, messages, user_blocks
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No messaging module or Socket.IO gateway exists.
- **Dependencies:** Socket.IO gateway; notifications
- **Next action:** Phase 3.

#### FR-CUS-031 — Presence, unread and message alerts
- **Priority / phase:** Should Have · Phase 3
- **SRS description:** Show online or offline status, unread counts and new-message notifications.
- **Acceptance criteria:** Unread count equals unread messages across devices.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** SRS §8.3 Socket.IO events; /conversations*, /blocks
- **Prisma model/table:** conversations, messages, user_blocks
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No messaging module or Socket.IO gateway exists.
- **Dependencies:** Socket.IO gateway; notifications
- **Next action:** Phase 3.

#### FR-CUS-032 — Block and report in chat
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Block another party or report a conversation.
- **Acceptance criteria:** A blocked sender cannot deliver messages.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** SRS §8.3 Socket.IO events; /conversations*, /blocks
- **Prisma model/table:** conversations, messages, user_blocks
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No messaging module or Socket.IO gateway exists.
- **Dependencies:** Socket.IO gateway; notifications
- **Next action:** Phase 3.

#### FR-CUS-033 — Shopping cart
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Add several products, change quantity, remove items, and view prices, delivery charges and totals grouped by shop.
- **Acceptance criteria:** Totals equal the sum of server-calculated lines and charges.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** customer/ShoppingCart.tsx; lib/cart.ts; /cart
- **Backend:** cart/cart.service.ts, cart.controller.ts
- **API:** GET /me/cart, POST /me/cart/items, PATCH/DELETE /me/cart/items/:id
- **Prisma model/table:** Cart, CartItem
- **Migration:** 20261218200000_add_customer_cart
- **Unit tests:** cart/cart.service.spec.ts
- **Integration/E2E tests:** web cart.test.tsx (no API e2e file for cart)
- **CI evidence:** PR #33 run 50299987003
- **Missing implementation:** Delivery charges per shop not yet in totals; no dedicated cart API e2e.
- **Dependencies:** FR-SEL-028 integration
- **Next action:** Add cart e2e.

#### FR-CUS-034 — Multi-shop checkout and place order
- **Priority / phase:** Must Have · Phase 3
- **Decision record (Owner register, supersedes the 19 Dec 2026 note that named #35 canonical):** D1 — `Checkout` → `Order` (table `orders`) → `OrderItem` (table `order_items`); no `CustomerOrder` or `SellerOrder` model. D2 / Order grouping — one `Order` per distinct `(checkoutId, shopId, branchId)`, `branchId` mandatory, one Checkout may span several branches of the same shop (SRS §7.1/§7.4: `orders.branch_id NOT NULL`; the FR-CUS-034 wording "per shop" is an SRS inconsistency resolved in favour of §7.1/§7.4). D4 — PR #36 is the sole logical migration starting point but is **not approved unchanged**; PR #35's migration must not be applied in the same lineage. O-01/B-01 — exactly one `Payment` per Checkout, created `PENDING` in the placement transaction. The 3-state checkout status (PLACED, CANCELLED, COMPLETED) and the 12-state SRS order machine (§6.10) are earlier Owner decisions not restated in the D1–D18 register; they are carried forward **pending Owner confirmation**.
- **SRS description:** Choose address and delivery method per shop and place one checkout that creates a separate seller order per shop.
- **Acceptance criteria:** A cart from 3 shops creates 1 checkout and 3 seller orders; 50 concurrent buyers of 1 unit produce exactly 1 success.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** BLOCKED — canonical schema not approved (D1/D4); #35: non-canonical implementation, CI failing; #36: schema only (logical start)
- **Frontend:** #35: CheckoutPage.tsx (158 lines)
- **Backend:** #35: orders/orders.service.ts (603 lines), reservation.service.ts rewrite
- **API:** #35: POST /me/orders (quote when confirmGrandTotal absent). SRS: POST /checkouts/quote, POST /checkouts
- **Prisma model/table:** #35: CustomerOrder/SellerOrder/OrderItem (SRS names: checkouts/orders/order_items); #36: Checkout/SellerOrder/OrderItem
- **Migration:** #35 and #36 both use timestamp 20261218210000 with different names
- **Unit tests:** #35: orders.service.spec.ts
- **Integration/E2E tests:** #35: orders.e2e-spec.ts (3-shop checkout, rollback, 50/100 concurrent buyers) — typecheck failure
- **CI evidence:** #35: FAIL (TS2531); #36: success (schema only)
- **Missing implementation:** Canonical schema and migration not yet approved (exact physical specification and Payment & Reservation contract not recovered); `Payment`, `PaymentEvent`, `OrderReservation` and durable idempotency do not exist; #35 contract diverges from SRS endpoint names (`POST /checkouts/quote`, `POST /checkouts`); online payment is out of Release 1 (COD only, D6); UI thin.
- **Dependencies:** FR-CUS-033, FR-CUS-005, FR-SEL-028, FR-SEL-014
- **Next action:** Agent 2 reconciles #36 into the canonical schema (D4); Agent 3 freezes the quote/placement contract (D13). Both need Owner approval before implementation; no PR is to be closed or merged without Owner authorization.

#### FR-CUS-035 — Order tracking
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Track placed, confirmed, processing, ready for delivery or pickup, shipped, delivered, cancelled, returned and refunded states.
- **Acceptance criteria:** An illegal transition returns 409; every change is timestamped with the actor.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** #35: partial (status on order detail)
- **Frontend:** –
- **Backend:** –
- **API:** GET /orders/{id}
- **Prisma model/table:** order_status_history (not in any PR)
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No status-history table in any PR; no seller status updates.
- **Dependencies:** FR-CUS-034, FR-SEL-026
- **Next action:** After the canonical checkout (D1/D4) is implemented.

#### FR-CUS-036 — Cancel an order [Added]
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Cancel a seller order before dispatch.
- **Acceptance criteria:** Stock is released exactly once even if pressed twice.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** #35: IMPLEMENTED_NOT_VERIFIED (customer cancel + reservation release)
- **Frontend:** –
- **Backend:** –
- **API:** #35: POST /me/orders/:id/seller-orders/:sid/cancel (SRS: POST /orders/{id}/cancel)
- **Prisma model/table:** #35 models
- **Migration:** –
- **Unit tests:** #35: orders.service.spec.ts
- **Integration/E2E tests:** #35: orders.e2e-spec.ts
- **CI evidence:** #35: FAIL
- **Missing implementation:** Seller-side cancel/reject absent; endpoint path differs from SRS.
- **Dependencies:** FR-CUS-034
- **Next action:** After the canonical checkout (D1/D4) is implemented.

#### FR-CUS-037 — Cash on Delivery
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Pay in cash at delivery or pickup where the shop allows it.
- **Acceptance criteria:** Reports separate collected and pending COD.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** #35: IMPLEMENTED_NOT_VERIFIED (COD opt-in, collection, summary)
- **Frontend:** –
- **Backend:** –
- **API:** #35: POST /seller/orders/:id/cod-collection, GET /seller/orders/cod-summary (SRS: POST /seller/orders/{id}/cod-…)
- **Prisma model/table:** #35 models
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** #35: orders.e2e-spec.ts
- **CI evidence:** #35: FAIL
- **Missing implementation:** Commission/ledger postings absent.
- **Dependencies:** FR-CUS-034, FR-ADM-018
- **Next action:** After the canonical checkout (D1/D4) is implemented.

#### FR-CUS-038 — Online payment
- **Priority / phase:** Must Have · Phase 5
- **SRS description:** Pay through an authorised gateway with bKash, Nagad, Rocket, cards or internet banking.
- **Acceptance criteria:** A forged callback changes nothing; a duplicated callback is processed once.
- **Status on main:** **BLOCKED_EXTERNAL_DEPENDENCY** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /payments/{checkoutId}/retry, POST /webhooks/sslcommerz/ipn, POST /payments/return/{result}
- **Prisma model/table:** payments, payment_events, transactions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No payment code. Needs SSLCommerz merchant approval, sandbox credentials, IPN signature/idempotency.
- **Dependencies:** Merchant account (owner)
- **Next action:** Owner provides sandbox credentials.

#### FR-CUS-039 — Receipts and transaction history
- **Priority / phase:** Must Have · Phase 5
- **SRS description:** View and download digital receipts and payment history.
- **Acceptance criteria:** Receipt totals equal stored transaction amounts.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET /me/payments, GET /payments/{id}/receipt
- **Prisma model/table:** payments, transactions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** FR-CUS-038
- **Next action:** After payments.

#### FR-CUS-040 — Return request
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Request a return with reason, description and evidence.
- **Acceptance criteria:** Requests outside the window are refused with the reason; every step is logged.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /order-items/{id}/return, POST /returns/{id}/escalate
- **Prisma model/table:** return_requests, disputes
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** Delivered orders
- **Next action:** Phase 3.

#### FR-CUS-041 — Refund tracking
- **Priority / phase:** Must Have · Phase 5
- **SRS description:** See refund amount, method and status from requested to completed.
- **Acceptance criteria:** Status matches the gateway query result after reconciliation.
- **Status on main:** **BLOCKED_EXTERNAL_DEPENDENCY** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET /refunds/{id}
- **Prisma model/table:** refunds
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented; gateway refunds need provider.
- **Dependencies:** FR-CUS-038
- **Next action:** After payments.

#### FR-CUS-042 — Notifications and preferences
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Deliver order, payment, delivery, message, refund, availability, price, offer and account-security notices in app, and by email or SMS where configured.
- **Acceptance criteria:** Each defined event creates the notification; delivery status is queryable.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** components/common/NotificationsPanel.tsx exists but is imported nowhere and calls a non-existent API
- **Backend:** –
- **API:** GET /notifications, POST /notifications/read, PATCH /me/notification-preferences, POST /me/push-subscriptions
- **Prisma model/table:** notifications, notification_deliveries, push_subscriptions (no Prisma model)
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No notification model or API; the panel is a dead component without backend.
- **Dependencies:** Notification module
- **Next action:** Phase 3.


### 6.2 Seller module

#### FR-SEL-001 — Business registration
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Register a business with owner name, business name, email, phone, address, map location and business category.
- **Acceptance criteria:** All required fields are validated; nothing is public before approval.
- **Status on main:** **VERIFIED** · **Open PRs/branch:** -
- **Frontend:** seller/BusinessRegistrationForm.tsx; /onboarding
- **Backend:** seller/seller.service.ts
- **API:** POST /seller/business, GET /seller/business
- **Prisma model/table:** SellerProfile, Shop, ShopBranch
- **Migration:** 20261214130000_add_seller_business
- **Unit tests:** seller.service.spec.ts (phone verified rule)
- **Integration/E2E tests:** seller-business.e2e-spec.ts (draft business/shop/branch once; incomplete input; isolation)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** SRS endpoint for PATCH /seller/business absent (profile edit).
- **Dependencies:** -
- **Next action:** -

#### FR-SEL-002 — Business verification submission
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Submit documents proving a legitimate seller.
- **Acceptance criteria:** Public URLs never expose a document; status changes notify the seller.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** seller/VerificationUploadForm.tsx, VerificationStatusCard.tsx
- **Backend:** seller/verification.service.ts; uploads
- **API:** POST/GET /seller/verification, POST /uploads, PUT /uploads/:id/content
- **Prisma model/table:** BusinessVerification, VerificationDocument, StoredFile
- **Migration:** 20261214140000_add_business_verification
- **Unit tests:** uploads specs
- **Integration/E2E tests:** business-verification.e2e-spec.ts (ownership/content/size, incomplete docs, resubmission, expiry)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** Seller notification on status change absent (no notification module); managed object storage/encryption keys are deployment work.
- **Dependencies:** Notifications; storage provider
- **Next action:** -

#### FR-SEL-003 — Business profile and media
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Edit description, logo, cover photo, shop pictures, contacts and business information.
- **Acceptance criteria:** Changes appear publicly within 1 minute.
- **Status on main:** **IN_PROGRESS** · **Open PRs/branch:** -
- **Frontend:** VerificationStatusCard / registration
- **Backend:** seller.service.ts
- **API:** GET /seller/business (SRS also PATCH /seller/business, PATCH /seller/shop/theme)
- **Prisma model/table:** SellerProfile, Shop
- **Migration:** 20261214130000_add_seller_business
- **Unit tests:** -
- **Integration/E2E tests:** seller-business.e2e-spec.ts (create only)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** No profile edit endpoint, no logo/banner/shop media management (no shop_media model), no tests for edit.
- **Dependencies:** uploads
- **Next action:** Implement profile edit and shop media.

#### FR-SEL-004 — Location, hours, closure and delivery availability
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Set map location, weekly hours, temporary closure and whether delivery is offered.
- **Acceptance criteria:** Customer status and nearby results reflect changes immediately.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** seller/ShopHoursPage; /seller/shop-hours
- **Backend:** seller.service.ts
- **API:** PATCH /seller/business/branches/:id/schedule (SRS: PUT /seller/branches/{id}/hours)
- **Prisma model/table:** BranchOpeningHour, BranchClosure
- **Migration:** 20261218110000_add_branch_hours_and_closures
- **Unit tests:** branch-hours.spec.ts
- **Integration/E2E tests:** seller-business.e2e-spec.ts (hours, closures, schedule validation)
- **CI evidence:** PR #22 run 50281849987
- **Missing implementation:** "Closed shop accepts no new delivery orders" needs checkout enforcement.
- **Dependencies:** FR-CUS-034
- **Next action:** -

#### FR-SEL-005 — Create and manage shop branches
- **Priority / phase:** Should Have · Phase 6
- **SRS description:** Add, edit and deactivate branches, each with location, hours, contacts and delivery settings.
- **Acceptance criteria:** Each branch holds its own stock and appears separately in nearby results.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET/POST /seller/branches, PATCH /seller/branches/{id}
- **Prisma model/table:** shop_branches (model exists; no management API)
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Only the primary branch is created at registration; no branch CRUD.
- **Dependencies:** Subscription limits (FR-ADM-014)
- **Next action:** Phase 6.

#### FR-SEL-006 — Create a product listing
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Add a product with name, category, subcategory, brand, description, specifications, condition, optional private purchase cost, selling price, discount price, quantity, availability, SKU or identifier, warranty, return policy and delivery information.
- **Acceptance criteria:** Publishing creates one listing, one inventory row per selected branch and an opening stock movement.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** seller/ListingsManager.tsx; /seller/listings
- **Backend:** seller/listings.service.ts
- **API:** POST/GET /seller/listings, GET /seller/catalog/match
- **Prisma model/table:** Listing, Product, ProductVariant, PriceHistory
- **Migration:** 20261216130000_add_catalogue
- **Unit tests:** listings-media.spec.ts
- **Integration/E2E tests:** catalogue.e2e-spec.ts (publish with stock/price history, drafts, validation, required attributes)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** Warranty, return policy and delivery fields absent from the listing form; POST /seller/catalog/suggestions absent.
- **Dependencies:** -
- **Next action:** -

#### FR-SEL-007 — Edit, activate, deactivate and delete listings
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Update price, description, images and category, activate or deactivate, and delete.
- **Acceptance criteria:** Another seller's update attempt returns 404; old orders keep old prices.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** ListingsManager
- **Backend:** listings.service.ts
- **API:** PATCH/DELETE /seller/listings/:id, POST /seller/listings/:id/status
- **Prisma model/table:** Listing
- **Migration:** 20261216130000_add_catalogue
- **Unit tests:** -
- **Integration/E2E tests:** catalogue.e2e-spec.ts (archive blocked by open reservations; archived filter)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** Full state matrix not covered.
- **Dependencies:** -
- **Next action:** -

#### FR-SEL-008 — Product images and videos
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Upload several images and an optional video link or short clip with alternative text.
- **Acceptance criteria:** Thumbnails are generated; non-image content with an image extension is rejected.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** ListingsManager media; ProductPage gallery
- **Backend:** listings.service.ts; uploads
- **API:** POST /seller/listings/:id/media/images|video-link, PATCH order/media, DELETE
- **Prisma model/table:** ListingMedia, StoredFile
- **Migration:** 20261218180000_add_listing_media
- **Unit tests:** listings-media.spec.ts
- **Integration/E2E tests:** web tests
- **CI evidence:** PR #28 run 50290165121; PR #29 run 50293977169
- **Missing implementation:** 320/800/1600 px WebP derivatives not generated (NFR-IMG-01).
- **Dependencies:** -
- **Next action:** -

#### FR-SEL-009 — Assign categories and brand
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Choose category, subcategory and brand, or suggest a missing one.
- **Acceptance criteria:** Publishing without a required attribute is refused with field names.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** ListingsManager
- **Backend:** listings.service.ts; admin-catalogue
- **API:** PUT /admin/categories/:id/attributes; seller listing routes
- **Prisma model/table:** Category, Attribute, Brand
- **Migration:** 20261216130000_add_catalogue
- **Unit tests:** -
- **Integration/E2E tests:** catalogue.e2e-spec.ts (required attributes, restricted categories)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** Seller brand suggestions and brand merge absent.
- **Dependencies:** FR-ADM-011
- **Next action:** -

#### FR-SEL-010 — Add stock and adjust quantity
- **Priority / phase:** Must Have · Phase 2
- **SRS description:** Add new stock or correct quantities with a reason.
- **Acceptance criteria:** On-hand equals the sum of all movements.
- **Status on main:** **VERIFIED** · **Open PRs/branch:** -
- **Frontend:** seller/InventoryManager.tsx; /seller/inventory
- **Backend:** seller/inventory.service.ts
- **API:** POST /seller/inventory/adjust (SRS: /seller/inventory/{id}/adjust)
- **Prisma model/table:** Inventory, StockMovement
- **Migration:** 20261217140000_inventory_branch_shop_guard; 20261217180000_stock_movement_integrity
- **Unit tests:** -
- **Integration/E2E tests:** inventory.e2e-spec.ts (adjusts, safe retries, immutable history, no adjust below reservations)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** -
- **Dependencies:** -
- **Next action:** -

#### FR-SEL-011 — Remove damaged or expired stock
- **Priority / phase:** Must Have · Phase 2
- **SRS description:** Write off damaged, lost or expired quantity.
- **Acceptance criteria:** The movement stores reason, user, time and quantity.
- **Status on main:** **VERIFIED** · **Open PRs/branch:** -
- **Frontend:** InventoryManager
- **Backend:** inventory.service.ts
- **API:** POST /seller/inventory/write-off
- **Prisma model/table:** StockMovement
- **Migration:** 20261217180000_stock_movement_integrity
- **Unit tests:** -
- **Integration/E2E tests:** inventory.e2e-spec.ts (write-offs, beyond-available rejected)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** Loss reporting waits on reports (FR-SEL-032).
- **Dependencies:** -
- **Next action:** -

#### FR-SEL-012 — Stock views and low-stock alerts
- **Priority / phase:** Must Have · Phase 2
- **SRS description:** View available, low-stock and out-of-stock products and receive alerts.
- **Acceptance criteria:** Crossing the threshold creates one notification.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** InventoryManager
- **Backend:** inventory.service.ts
- **API:** GET /seller/inventory, PATCH /seller/inventory/:id/threshold
- **Prisma model/table:** Inventory
- **Migration:** 20261217190000_inventory_low_stock_alerts
- **Unit tests:** -
- **Integration/E2E tests:** inventory.e2e-spec.ts (partial)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** Acceptance "crossing threshold creates one notification": no notification module exists.
- **Dependencies:** Notification module
- **Next action:** -

#### FR-SEL-013 — Stock movement history
- **Priority / phase:** Must Have · Phase 2
- **SRS description:** See every stock change with before and after quantity, source and user.
- **Acceptance criteria:** Every change from any source, including AI, has one entry.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** InventoryManager history/export
- **Backend:** inventory.service.ts
- **API:** GET /seller/inventory/:id/movements[/export]
- **Prisma model/table:** StockMovement (append-only)
- **Migration:** 20261217180000_stock_movement_integrity
- **Unit tests:** -
- **Integration/E2E tests:** inventory.e2e-spec.ts (immutable history)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** "Every change from any source including AI": AI and online-order sources not yet present.
- **Dependencies:** FR-CUS-034, AI
- **Next action:** -

#### FR-SEL-014 — Automatic reservation and overselling prevention
- **Priority / phase:** Must Have · Phase 2
- **SRS description:** Reserve stock when an order is placed, deduct when goods leave, release on cancellation or expiry.
- **Acceptance criteria:** Concurrency test of 100 parallel requests for 10 units yields exactly 10 successes; replaying a request changes nothing.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** #35 rewrites reservation.service.ts (+127/-84): regression risk
- **Frontend:** -
- **Backend:** seller/reservation.service.ts
- **API:** POST/DELETE /inventory/reservations, POST /seller/inventory/reservations/:id/fulfill
- **Prisma model/table:** InventoryReservation, Inventory
- **Migration:** 20261217200000_inventory_reservations
- **Unit tests:** -
- **Integration/E2E tests:** inventory.e2e-spec.ts (100 concurrent reservations for 10 units, idempotent replay, single release, expiry)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** Reservation is not yet tied to checkout on main; expiry runs from an in-process setInterval (not multi-instance safe, NFR-REL-03/05). The earlier status document said the 100-way test was missing; the test exists.
- **Dependencies:** FR-CUS-034
- **Next action:** Re-run reservation regression tests after the canonical checkout transaction is implemented (Agent 3).

#### FR-SEL-015 — Record offline sale manually
- **Priority / phase:** Must Have · Phase 2
- **SRS description:** Record a physical-shop sale with product, quantity and price, from the dashboard.
- **Acceptance criteria:** The example gives stock 18 immediately on the public page.
- **Status on main:** **VERIFIED** · **Open PRs/branch:** -
- **Frontend:** InventoryManager sale form
- **Backend:** seller/offline-sales.service.ts
- **API:** POST /seller/inventory/offline-sales (SRS: POST /seller/offline-sales)
- **Prisma model/table:** OfflineSale, OfflineSaleLine, StockMovement
- **Migration:** 20261217220000_offline_sales
- **Unit tests:** -
- **Integration/E2E tests:** inventory.e2e-spec.ts (price snapshot, immediate public stock decrease, idempotent references)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** -
- **Dependencies:** -
- **Next action:** -

#### FR-SEL-016 — Sales records and history
- **Priority / phase:** Must Have · Phase 2
- **SRS description:** Keep online and offline sales with date, time, product, quantity, unit price and total, and show complete history.
- **Acceptance criteria:** Filtered totals equal the sum of rows.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** #38: sales history page (CI green)
- **Frontend:** InventoryManager history; #38: SellerSalesPage
- **Backend:** offline-sales.service.ts
- **API:** GET /seller/inventory/offline-sales (SRS: GET /seller/sales)
- **Prisma model/table:** OfflineSale
- **Migration:** 20261217220000_offline_sales
- **Unit tests:** -
- **Integration/E2E tests:** inventory.e2e-spec.ts (filters, pagination, totals reconcile)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** Online sales recognised on delivery/pickup need orders.
- **Dependencies:** FR-CUS-034
- **Next action:** -

#### FR-SEL-017 — Void or correct an offline sale [Added]
- **Priority / phase:** Must Have · Phase 2
- **SRS description:** Reverse a wrongly entered offline sale.
- **Acceptance criteria:** Stock returns exactly once.
- **Status on main:** **VERIFIED** · **Open PRs/branch:** -
- **Frontend:** InventoryManager
- **Backend:** offline-sales.service.ts
- **API:** PATCH /seller/inventory/offline-sales/:id/void (SRS: POST …/{id}/void)
- **Prisma model/table:** OfflineSale
- **Migration:** 20261217230000_offline_sale_void
- **Unit tests:** -
- **Integration/E2E tests:** inventory.e2e-spec.ts (void once, restores stock, reason, 7-day window)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** -
- **Dependencies:** -
- **Next action:** -

#### FR-SEL-018 — Unified online and offline synchronisation
- **Priority / phase:** Must Have · Phase 2
- **SRS description:** Both channels read and write the same inventory record.
- **Acceptance criteria:** After mixed concurrent online and offline operations, on-hand equals opening stock plus all movements.
- **Status on main:** **IN_PROGRESS** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** reservation + offline sales share Inventory
- **API:** –
- **Prisma model/table:** Inventory, StockMovement
- **Migration:** –
- **Unit tests:** -
- **Integration/E2E tests:** inventory.e2e-spec.ts covers offline and reservation paths separately
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** No mixed online/offline concurrency test; online orders not on main.
- **Dependencies:** FR-CUS-034
- **Next action:** After the canonical checkout (D1/D4) is implemented.

#### FR-SEL-019 — POS integration API
- **Priority / phase:** Could Have · Phase 7
- **SRS description:** Let an existing POS push sales and pull stock through an authenticated API.
- **Acceptance criteria:** Re-sending a batch changes nothing.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /integrations/pos/sales, GET /integrations/pos/stock, /seller/api-keys
- **Prisma model/table:** api_keys
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** -
- **Next action:** Phase 7.

#### FR-SEL-020 — Import products and stock from a file
- **Priority / phase:** Should Have · Phase 2
- **SRS description:** Bulk add or update from CSV or Excel using a template.
- **Acceptance criteria:** Preview changes nothing; applied results match the preview.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /seller/imports, POST /seller/imports/{id}/apply
- **Prisma model/table:** files
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No import route exists.
- **Dependencies:** -
- **Next action:** Phase 2.

#### FR-SEL-021 — Regular and discounted prices
- **Priority / phase:** Must Have · Phase 2
- **SRS description:** Set the regular price and an optional discounted price with validity dates.
- **Acceptance criteria:** Effective price is correct before, during and after the window.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** ListingsManager price fields
- **Backend:** listings.service.ts
- **API:** listing create/update
- **Prisma model/table:** Listing(regularPrice, salePrice window), PriceHistory
- **Migration:** 20261216130000_add_catalogue
- **Unit tests:** -
- **Integration/E2E tests:** catalogue.e2e-spec.ts (price history on scheduled sale window)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** Offers (POST /seller/offers) absent.
- **Dependencies:** -
- **Next action:** -

#### FR-SEL-022 — Promotional offers
- **Priority / phase:** Should Have · Phase 3
- **SRS description:** Create limited-time, minimum-quantity, bundle and selected-product offers with start and end dates, including free delivery.
- **Acceptance criteria:** Each offer type passes a price calculation test at its boundaries.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST/PATCH /seller/offers
- **Prisma model/table:** offers, offer_listings
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** FR-SEL-021
- **Next action:** Phase 3.

#### FR-SEL-023 — Configure pre-order and made-to-order
- **Priority / phase:** Should Have · Phase 3
- **SRS description:** Mark listings for pre-order or made-to-order and set preparation time, expected date, minimum quantity and advance.
- **Acceptance criteria:** Terms are snapshotted on each pre-order.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** PUT /seller/listings/{id}/delivery; POST /pre-orders
- **Prisma model/table:** pre_orders
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** -
- **Next action:** Phase 3.

#### FR-SEL-024 — Process pre-orders
- **Priority / phase:** Should Have · Phase 3
- **SRS description:** Accept or decline pre-orders and update preparation status.
- **Acceptance criteria:** Each status change notifies the customer.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /seller/pre-orders/{id}/…
- **Prisma model/table:** pre_orders
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** FR-SEL-023
- **Next action:** Phase 3.

#### FR-SEL-025 — View, accept or reject new orders
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** See new orders with needed customer and item details and accept or reject with reason.
- **Acceptance criteria:** Accept and reject are possible once only.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** #35: only COD summary/collection routes; no list/accept/reject
- **Frontend:** –
- **Backend:** –
- **API:** GET /seller/orders, POST /seller/orders/{id}/accept|reject
- **Prisma model/table:** orders (#35 SellerOrder)
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No seller order list or accept/reject on main or in any PR.
- **Dependencies:** FR-CUS-034
- **Next action:** After the canonical checkout (D1/D4) is implemented.

#### FR-SEL-026 — Prepare orders, update status and cancel
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Move orders through processing, ready, shipped and delivered, or cancel with reason, and keep history.
- **Acceptance criteria:** Overdue orders are flagged to seller and admin.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /seller/orders/{id}/status
- **Prisma model/table:** order_status_history
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** FR-SEL-025
- **Next action:** After SEL-025.

#### FR-SEL-027 — Manage returns and refunds
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Approve or reject return requests, record received goods and request refunds.
- **Acceptance criteria:** Refund cannot exceed item amount plus returnable charges.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /seller/returns/{id}/decision|received
- **Prisma model/table:** return_requests, refunds
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** FR-CUS-040
- **Next action:** Phase 3.

#### FR-SEL-028 — Delivery settings
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Offer home delivery, shop pickup, local delivery and third-party courier with charges, free-delivery rules, areas and estimated time, per shop or product.
- **Acceptance criteria:** Free-delivery threshold and area rules calculate correctly.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** #35 adds cashOnDeliveryEnabled to DTO
- **Frontend:** seller/DeliverySettingsPage.tsx; /seller/delivery
- **Backend:** seller/seller.service.ts
- **API:** GET/PATCH /seller/business/branches/:id/delivery-settings (SRS: PUT /seller/branches/{id}/delivery)
- **Prisma model/table:** BranchDeliverySettings, DeliveryZone, InventoryDeliveryException
- **Migration:** 20261218203000_add_seller_delivery_settings
- **Unit tests:** -
- **Integration/E2E tests:** seller-business.e2e-spec.ts (save/validate delivery settings)
- **CI evidence:** PR #34 run 50311119631
- **Missing implementation:** Checkout does not yet consume the settings on main.
- **Dependencies:** FR-CUS-034
- **Next action:** -

#### FR-SEL-029 — Add delivery and courier information
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Record delivery person or courier, tracking number and notes.
- **Acceptance criteria:** Tracking data is visible on the customer timeline.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /seller/orders/{id}/status (courier info)
- **Prisma model/table:** delivery_information
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** FR-SEL-026
- **Next action:** Phase 3.

#### FR-SEL-030 — Customer communication and customer list
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Message customers and view customers who ordered or messaged with their order history at this shop.
- **Acceptance criteria:** A seller cannot list customers of another shop.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET /seller/customers; /conversations*
- **Prisma model/table:** conversations, messages
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** Messaging
- **Next action:** Phase 3.

#### FR-SEL-031 — Business dashboard
- **Priority / phase:** Must Have · Phase 2
- **SRS description:** Show total sales, orders, products, available and out-of-stock items, revenue, estimated profit and pending payments.
- **Acceptance criteria:** Cards equal the matching report totals.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** #38: IMPLEMENTED_NOT_VERIFIED (CI green; online-order metrics unavailable)
- **Frontend:** #38: SellerDashboardPage.tsx; /seller
- **Backend:** #38: seller.service.ts dashboard
- **API:** #38: GET /seller/business/dashboard (SRS: GET /seller/dashboard)
- **Prisma model/table:** existing models
- **Migration:** –
- **Unit tests:** #38: seller.dashboard.spec.ts
- **Integration/E2E tests:** #38: e2e/seller-dashboard.spec.ts
- **CI evidence:** #38 head 28cf823: success
- **Missing implementation:** Online order metrics; endpoint name differs from SRS.
- **Dependencies:** FR-CUS-034
- **Next action:** Merge #38 after review.

#### FR-SEL-032 — Sales and financial reports
- **Priority / phase:** Must Have · Phase 2
- **SRS description:** Daily, weekly and monthly sales, best sellers, and separate online, offline, cancelled and pending-payment figures, filtered by date, product, category and sales type.
- **Acceptance criteria:** Report totals reconcile with transaction rows for a seeded data set.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** #38: partial (30-day offline sales only)
- **Frontend:** –
- **Backend:** –
- **API:** GET /seller/reports/{type}
- **Prisma model/table:** offline_sales; orders
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Combined online/offline and financial reports absent.
- **Dependencies:** FR-CUS-034
- **Next action:** Phase 2/3.

#### FR-SEL-033 — Expenses and estimated profit
- **Priority / phase:** Must Have · Phase 2
- **SRS description:** Record expenses and see estimated profit = selling revenue - product cost - applicable expenses, distinct from gross sales and received payments.
- **Acceptance criteria:** Seeded data gives exactly the expected four figures.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST/GET /seller/expenses
- **Prisma model/table:** expenses
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No expense model.
- **Dependencies:** -
- **Next action:** Phase 2.

#### FR-SEL-034 — Download reports
- **Priority / phase:** Should Have · Phase 2
- **SRS description:** Export reports to PDF or Excel.
- **Acceptance criteria:** Exported totals equal screen totals.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /seller/reports/{type}/export, GET /seller/exports/{id}
- **Prisma model/table:** files
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented (only stock-movement CSV export exists).
- **Dependencies:** FR-SEL-032
- **Next action:** Phase 2.

#### FR-SEL-035 — Respond to reviews and report abuse
- **Priority / phase:** Should Have · Phase 3
- **SRS description:** View reviews and ratings, reply publicly, report fake or abusive reviews and see complaints about the shop.
- **Acceptance criteria:** No seller endpoint can remove a review.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET /seller/reviews, POST /seller/reviews/{id}/reply
- **Prisma model/table:** reviews
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** FR-CUS-023
- **Next action:** Phase 3.

#### FR-SEL-036 — Subscription: view, upgrade and renew
- **Priority / phase:** Must Have · Phase 5
- **SRS description:** See plan, limits and usage, and upgrade, renew or cancel using supported payment methods.
- **Acceptance criteria:** Limits change immediately after validated payment.
- **Status on main:** **BLOCKED_EXTERNAL_DEPENDENCY** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET /plans, GET /seller/subscription, POST /seller/subscription/checkout|cancel
- **Prisma model/table:** subscription_plans, subscriptions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No subscription model; payment provider required.
- **Dependencies:** FR-ADM-013, payments
- **Next action:** Owner provides gateway.

#### FR-SEL-037 — Shop customisation
- **Priority / phase:** Could Have · Phase 6
- **SRS description:** Premium options for shop page appearance such as featured products and banner.
- **Acceptance criteria:** Settings apply only while the entitlement is active.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** PATCH /seller/shop/theme
- **Prisma model/table:** shops, content_blocks
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** FR-SEL-003
- **Next action:** Phase 6.


### 6.3 Administrator module

#### FR-ADM-001 — Secure admin sign-in
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Admin accounts use a separate sign-in with multi-factor authentication [Added].
- **Acceptance criteria:** Without a valid code no admin endpoint is reachable.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** #31: IMPLEMENTED_NOT_VERIFIED (CI success on 9c001b0; super-admin recovery missing)
- **Frontend:** #31: admin/AdminLoginPage.tsx; /admin/login
- **Backend:** #31: admin-mfa.service.ts, admin-mfa.guard.ts, admin-totp.ts
- **API:** #31: POST /admin/auth/login, /admin/auth/mfa/{setup,enable,verify}, GET status (SRS: POST /admin/auth/mfa)
- **Prisma model/table:** #31: AdminMfa (SRS: mfa_secrets)
- **Migration:** #31: 20261218183000_admin_mfa_session_gate (sorts before merged 190000–203000)
- **Unit tests:** #31: admin-totp.spec.ts etc.
- **Integration/E2E tests:** #31: admin-mfa.e2e-spec.ts
- **CI evidence:** #31: success (7 earlier runs failed/cancelled)
- **Missing implementation:** On main every /admin/* route and GET /auth/admin-test are reachable with a plain ADMIN token — no MFA (SRS acceptance: "Without a valid code no admin endpoint is reachable"). Migration ordering needs a decision.
- **Dependencies:** -
- **Next action:** Owner: fix #31 migration timestamp, rebase, merge.

#### FR-ADM-002 — Admin dashboard counts
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Show customers; sellers total, verified, active, inactive and premium; products total and available; orders total, completed and cancelled; platform and subscription revenue; payment transactions; reported products; complaints.
- **Acceptance criteria:** Counts match database queries on seeded data.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** #31: IMPLEMENTED_NOT_VERIFIED (partial metrics; unavailable ones labelled)
- **Frontend:** #31: AdminDashboardPage.tsx
- **Backend:** #31: admin.service.ts
- **API:** #31: GET /admin/dashboard
- **Prisma model/table:** existing models
- **Migration:** –
- **Unit tests:** #31: admin.service.spec.ts
- **Integration/E2E tests:** #31: admin-mfa.e2e-spec.ts
- **CI evidence:** #31: success
- **Missing implementation:** Order metrics need orders.
- **Dependencies:** FR-ADM-001, FR-CUS-034
- **Next action:** With #31.

#### FR-ADM-003 — Dashboard charts
- **Priority / phase:** Should Have · Phase 6
- **SRS description:** Charts for customer and seller growth, monthly sales, revenue, product categories, orders and premium subscriptions.
- **Acceptance criteria:** Chart values equal the summary data.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET /admin/reports/finance (+dashboard)
- **Prisma model/table:** report_summaries
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** FR-ADM-002
- **Next action:** Phase 6.

#### FR-ADM-004 — View and search customers
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** View, search and filter customers, their activity and order history.
- **Acceptance criteria:** Search by name, phone or email returns the account.
- **Status on main:** **IN_PROGRESS** · **Open PRs/branch:** #31: IMPLEMENTED_NOT_VERIFIED (customer search, detail, activity UI)
- **Frontend:** #31: AdminUsersPage, AdminCustomerDetailPage
- **Backend:** admin/admin.service.ts getUsers (main)
- **API:** main: GET /admin/users (unpaginated list of all users); #31: GET /admin/customers, /admin/customers/:id, /activity
- **Prisma model/table:** User
- **Migration:** –
- **Unit tests:** -
- **Integration/E2E tests:** -
- **CI evidence:** main: none
- **Missing implementation:** Main endpoint returns every user with no pagination (violates NFR-PERF-05) and no search/tests; no UI on main.
- **Dependencies:** FR-ADM-001
- **Next action:** Land #31.

#### FR-ADM-005 — Restrict customer accounts and handle reports
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Suspend or reactivate customers and investigate reports against them.
- **Acceptance criteria:** Suspension revokes sessions immediately.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** #31: IMPLEMENTED_NOT_VERIFIED (PATCH /admin/users/:id/status)
- **Frontend:** –
- **Backend:** –
- **API:** #31: PATCH /admin/users/:id/status (SRS: POST /admin/users/{id}/status)
- **Prisma model/table:** User.status, UserSession
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** #31: admin-users.spec.ts (web)
- **CI evidence:** #31: success
- **Missing implementation:** Report handling (FR-CUS-025) absent.
- **Dependencies:** FR-ADM-001
- **Next action:** Land #31.

#### FR-ADM-006 — View and manage sellers
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Search sellers and view profile, shops, locations, products, sales history and ratings.
- **Acceptance criteria:** All listed sections load for a seeded seller.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET /admin/sellers, /admin/sellers/{id}, /admin/sellers/top
- **Prisma model/table:** SellerProfile
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing beyond verification queue.
- **Dependencies:** -
- **Next action:** Phase 1.

#### FR-ADM-007 — Verify businesses
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Approve or reject verification requests with reasons.
- **Acceptance criteria:** Only approval makes the shop public.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** -
- **Frontend:** components/admin/VerificationReviewQueue.tsx (rendered inside /onboarding for ADMIN; no dedicated admin route)
- **Backend:** admin/admin-verifications.controller.ts
- **API:** GET /admin/verifications[/:id], POST /admin/verifications/:id/decision, GET …/documents/:docId/link
- **Prisma model/table:** BusinessVerification, VerificationDocument, AuditLog
- **Migration:** 20261214140000_add_business_verification
- **Unit tests:** -
- **Integration/E2E tests:** business-verification.e2e-spec.ts; web e2e/verification.spec.ts
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** No explicit test that a shop stays non-public until approval; admin routes lack MFA until #31.
- **Dependencies:** FR-ADM-001
- **Next action:** Add public-visibility test.

#### FR-ADM-008 — Suspend or reactivate sellers
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Suspend sellers after investigation and reactivate them.
- **Acceptance criteria:** A suspended shop disappears from search within 1 minute.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** #31: PATCH status may cover users (not sellers specifically)
- **Frontend:** –
- **Backend:** –
- **API:** POST /admin/users/{id}/status
- **Prisma model/table:** User.status
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Seller suspension hiding listings not implemented.
- **Dependencies:** FR-ADM-001
- **Next action:** Phase 1.

#### FR-ADM-009 — Top-performing sellers
- **Priority / phase:** Could Have · Phase 6
- **SRS description:** Rank sellers by sales, completed orders, ratings, availability, satisfaction and subscription revenue.
- **Acceptance criteria:** Rankings reproduce from seeded data.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET /admin/sellers/top
- **Prisma model/table:** orders
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** Orders
- **Next action:** Phase 6.

#### FR-ADM-010 — Manage categories and subcategories
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Add, edit, reorder and remove categories with Bangla and English names.
- **Acceptance criteria:** A used category cannot be hard-deleted.
- **Status on main:** **PARTIALLY_VERIFIED** · **Open PRs/branch:** branch 8e70e2e (UI; NOT counted)
- **Frontend:** none on main (UI only in unverified branch 8e70e2e)
- **Backend:** admin/admin-catalogue.controller.ts
- **API:** POST /admin/categories, PATCH/DELETE /admin/categories/:id (SRS also GET)
- **Prisma model/table:** Category
- **Migration:** 20261216130000_add_catalogue
- **Unit tests:** -
- **Integration/E2E tests:** catalogue.e2e-spec.ts ("manages brands, categories and attributes as an admin only", restricted-category tests)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** No admin UI on main; no GET /admin/categories on main; used-category delete refusal not in a named main test (added in the unverified branch).
- **Dependencies:** -
- **Next action:** Rebase 8e70e2e, verify, Draft PR.

#### FR-ADM-011 — Manage brands and attributes
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Manage brands, product attributes, synonyms and seller suggestions.
- **Acceptance criteria:** Merging brands leaves no orphan records.
- **Status on main:** **IN_PROGRESS** · **Open PRs/branch:** -
- **Frontend:** none
- **Backend:** admin-catalogue.controller.ts
- **API:** POST /admin/brands, PUT /admin/categories/:id/attributes
- **Prisma model/table:** Brand, Attribute
- **Migration:** 20261216130000_add_catalogue
- **Unit tests:** -
- **Integration/E2E tests:** catalogue.e2e-spec.ts (admin-only management)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** No brand edit/merge, no attribute list, no UI.
- **Dependencies:** FR-ADM-010
- **Next action:** Next UI cycle.

#### FR-ADM-012 — Product moderation and platform rules
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Review reported products, remove fake or prohibited listings, suspend misleading ones and manage platform-wide product rules.
- **Acceptance criteria:** Removed listings are not purchasable or searchable and the action is audited.
- **Status on main:** **IN_PROGRESS** · **Open PRs/branch:** -
- **Frontend:** admin/ProductReviewQueue.tsx; /admin/catalogue
- **Backend:** admin-catalogue.controller.ts
- **API:** GET /admin/products, POST /admin/products/:id/decision (SRS also POST /admin/listings/{id}/status)
- **Prisma model/table:** Product, Category.restricted
- **Migration:** 20261216130000_add_catalogue
- **Unit tests:** -
- **Integration/E2E tests:** catalogue.e2e-spec.ts (proposal approval, concurrent decisions, restricted categories); web product-review-queue.test.tsx
- **CI evidence:** PR #23 run 50284304037
- **Missing implementation:** Removing a live listing, prohibited keywords and authority approvals absent.
- **Dependencies:** -
- **Next action:** Phase 3.

#### FR-ADM-013 — Manage subscription plans
- **Priority / phase:** Must Have · Phase 5
- **SRS description:** Create plans such as Free, Basic, Pro and Business with price, duration, listing limit, AI limit, branch limit, features, promotional benefits and active state.
- **Acceptance criteria:** No price or limit is hard-coded.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET/POST /admin/plans, PATCH /admin/plans/{id}
- **Prisma model/table:** subscription_plans/entitlement_overrides/content_blocks/platform_settings/user_roles.admin_group
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** FR-ADM-001
- **Next action:** Later phase.

#### FR-ADM-014 — Enforce listing and plan limits
- **Priority / phase:** Must Have · Phase 2
- **SRS description:** Automatically enforce active-listing and feature limits, with authorised per-seller overrides.
- **Acceptance criteria:** Parallel publish requests cannot exceed the limit.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** enforced inside seller listing/branch routes
- **Prisma model/table:** subscription_plans
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No plan limits.
- **Dependencies:** FR-ADM-013
- **Next action:** Phase 2.

#### FR-ADM-015 — Subscription history and special offers
- **Priority / phase:** Should Have · Phase 5
- **SRS description:** View subscriptions, renewals, cancellations and payments and create special offers.
- **Acceptance criteria:** Every state change appears in history.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET /admin/subscriptions, POST /admin/sellers/{id}/overrides
- **Prisma model/table:** subscription_plans/entitlement_overrides/content_blocks/platform_settings/user_roles.admin_group
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** FR-ADM-001
- **Next action:** Later phase.

#### FR-ADM-016 — Payment oversight
- **Priority / phase:** Must Have · Phase 5
- **SRS description:** View customer payments, subscription payments, commissions, refunds, failed and pending transactions, gateway status and history.
- **Acceptance criteria:** Each transaction has a traceable event chain.
- **Status on main:** **BLOCKED_EXTERNAL_DEPENDENCY** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET /admin/payments, POST /admin/payments/{id}/…
- **Prisma model/table:** payments
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No payment code; provider needed.
- **Dependencies:** FR-CUS-038
- **Next action:** Owner provides gateway.

#### FR-ADM-017 — Financial reports
- **Priority / phase:** Must Have · Phase 5
- **SRS description:** Show total transaction value, platform revenue, subscription income, commission income, refunds, gateway fees and net platform income separately.
- **Acceptance criteria:** Totals reconcile to the ledger to the paisa.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET /admin/reports/finance
- **Prisma model/table:** commission_rules, commissions, seller_payouts, transactions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** Orders + payments
- **Next action:** Phase 5.

#### FR-ADM-018 — Configure commissions
- **Priority / phase:** Must Have · Phase 5
- **SRS description:** Set fixed, percentage, category-based or seller-specific commission rules with effective dates.
- **Acceptance criteria:** Each order item resolves to exactly one rule.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET/POST /admin/commission-rules
- **Prisma model/table:** commission_rules, commissions, seller_payouts, transactions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** Orders + payments
- **Next action:** Phase 5.

#### FR-ADM-019 — Calculate commissions automatically
- **Priority / phase:** Must Have · Phase 5
- **SRS description:** Calculate commission per order item and record it.
- **Acceptance criteria:** Sample cases for every rule type and partial refund match.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** commission posting at delivery
- **Prisma model/table:** commission_rules, commissions, seller_payouts, transactions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** Orders + payments
- **Next action:** Phase 5.

#### FR-ADM-020 — Seller payouts and settlement records
- **Priority / phase:** Must Have · Phase 5
- **SRS description:** Maintain what each seller earned, owes or has been paid, distinguishing customer payments, seller earnings, platform revenue and gateway charges.
- **Acceptance criteria:** Statement balance equals the ledger sum and cannot be paid twice.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /admin/payouts/generate, POST /admin/payouts/{id}/status
- **Prisma model/table:** commission_rules, commissions, seller_payouts, transactions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** Orders + payments
- **Next action:** Phase 5.

#### FR-ADM-021 — Website content management
- **Priority / phase:** Should Have · Phase 6
- **SRS description:** Manage banners, featured products and shops, promotional sections, website text, homepage categories, announcements, FAQs, terms and privacy policy in both languages.
- **Acceptance criteria:** Published changes appear within 1 minute; old versions are retrievable.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET /admin/content, PUT /admin/content/{key}
- **Prisma model/table:** subscription_plans/entitlement_overrides/content_blocks/platform_settings/user_roles.admin_group
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** FR-ADM-001
- **Next action:** Later phase.

#### FR-ADM-022 — Platform settings, maintenance and announcements
- **Priority / phase:** Should Have · Phase 6
- **SRS description:** Configure settings, maintenance mode and system-wide announcements.
- **Acceptance criteria:** Maintenance mode returns 503 to users and still processes gateway callbacks.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** PATCH /admin/settings, POST /admin/announcements
- **Prisma model/table:** subscription_plans/entitlement_overrides/content_blocks/platform_settings/user_roles.admin_group
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** FR-ADM-001
- **Next action:** Later phase.

#### FR-ADM-023 — Complaints handling
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Receive, assign, investigate and resolve customer and seller complaints.
- **Acceptance criteria:** The queue shows age and highlights cases over 72 hours.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET /admin/complaints, PATCH /admin/complaints/{id}
- **Prisma model/table:** complaints
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** FR-CUS-025
- **Next action:** Phase 3.

#### FR-ADM-024 — Moderation and fraud investigation
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Review reports on customers, sellers, products, reviews and permitted conversations; investigate fake products, fraud and misleading prices; remove content and suspend accounts.
- **Acceptance criteria:** Each action has actor, reason, time and target.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /admin/reviews/{id}/hide, GET /admin/conversations/{id}, POST /admin/disputes/{id}/resolve
- **Prisma model/table:** moderation_actions, disputes
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** Reviews, messaging
- **Next action:** Phase 3.

#### FR-ADM-025 — Audit logs and login history
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** View admin login and action history, including subscription, verification, restriction, removal, financial and configuration changes.
- **Acceptance criteria:** No interface or API can edit or delete an entry.
- **Status on main:** **IN_PROGRESS** · **Open PRs/branch:** #31: IMPLEMENTED_NOT_VERIFIED (GET /admin/audit-logs UI)
- **Frontend:** –
- **Backend:** AuditLog writes across modules; LoginAttempt (lockout counters)
- **API:** #31: GET /admin/audit-logs (SRS: GET /admin/login-history)
- **Prisma model/table:** AuditLog (append-only); SRS login_events not modelled
- **Migration:** 20261213183858_init_identity
- **Unit tests:** -
- **Integration/E2E tests:** -
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** No admin read API on main; no login-history table (LoginAttempt is not a history).
- **Dependencies:** FR-ADM-001
- **Next action:** With #31.

#### FR-ADM-026 — Admin groups and permissions
- **Priority / phase:** Should Have · Phase 6
- **SRS description:** Assign admins to permission groups.
- **Acceptance criteria:** A Moderator cannot call finance endpoints.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /admin/admins
- **Prisma model/table:** subscription_plans/entitlement_overrides/content_blocks/platform_settings/user_roles.admin_group
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** FR-ADM-001
- **Next action:** Later phase.


### 6.4 AI module

#### FR-AI-001 — Natural-language product search
- **Priority / phase:** Must Have · Phase 4
- **SRS description:** Understand requests such as "Find a Samsung phone under 20,000 BDT", "আমার কাছাকাছি কোন দোকানে কম দামে চাল পাওয়া যাবে?" or "Find the cheapest grocery shop near me".
- **Acceptance criteria:** At least 85% correct filter extraction on a 100-query bilingual test set (validate).
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /ai/search/parse
- **Prisma model/table:** ai_usage_logs, ai_pending_actions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No AI module, provider integration, usage logging or consent flow exists.
- **Dependencies:** AI provider key (owner); FR-AI-019 guardrails first
- **Next action:** Phase 4/6.

#### FR-AI-002 — Voice search
- **Priority / phase:** Should Have · Phase 4
- **SRS description:** Speak a query in Bangla or English.
- **Acceptance criteria:** Transcript is always visible and editable before or with results.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /ai/transcribe
- **Prisma model/table:** ai_usage_logs, ai_pending_actions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No AI module, provider integration, usage logging or consent flow exists.
- **Dependencies:** AI provider key (owner); FR-AI-019 guardrails first
- **Next action:** Phase 4/6.

#### FR-AI-003 — Image-assisted product search
- **Priority / phase:** Could Have · Phase 4
- **SRS description:** Upload a product photo to find matching products.
- **Acceptance criteria:** Results are real catalogue items labelled "possible matches".
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /ai/search/image
- **Prisma model/table:** ai_usage_logs, ai_pending_actions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No AI module, provider integration, usage logging or consent flow exists.
- **Dependencies:** AI provider key (owner); FR-AI-019 guardrails first
- **Next action:** Phase 4/6.

#### FR-AI-004 — Recommendations by requirement and budget
- **Priority / phase:** Should Have · Phase 4
- **SRS description:** Recommend products and nearby low-price shops for stated needs and budget, and suggest alternatives.
- **Acceptance criteria:** Every recommended item exists, is within the stated budget or is flagged as above it.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /ai/assistant/messages
- **Prisma model/table:** ai_usage_logs, ai_pending_actions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No AI module, provider integration, usage logging or consent flow exists.
- **Dependencies:** AI provider key (owner); FR-AI-019 guardrails first
- **Next action:** Phase 4/6.

#### FR-AI-005 — Compare and explain specifications
- **Priority / phase:** Should Have · Phase 4
- **SRS description:** Explain differences between products in plain Bangla or English.
- **Acceptance criteria:** Each stated value matches the record.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /ai/assistant/messages
- **Prisma model/table:** ai_usage_logs, ai_pending_actions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No AI module, provider integration, usage logging or consent flow exists.
- **Dependencies:** AI provider key (owner); FR-AI-019 guardrails first
- **Next action:** Phase 4/6.

#### FR-AI-006 — Review summaries
- **Priority / phase:** Could Have · Phase 4
- **SRS description:** Summarise reviews of a product or shop.
- **Acceptance criteria:** Summary mentions the review count and links to the reviews.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /ai/reviews/summary
- **Prisma model/table:** ai_usage_logs, ai_pending_actions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No AI module, provider integration, usage logging or consent flow exists.
- **Dependencies:** AI provider key (owner); FR-AI-019 guardrails first
- **Next action:** Phase 4/6.

#### FR-AI-007 — Order-related questions
- **Priority / phase:** Should Have · Phase 4
- **SRS description:** Answer questions about own orders, delivery and returns.
- **Acceptance criteria:** Asking about another user's order reveals nothing.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /ai/assistant/messages
- **Prisma model/table:** ai_usage_logs, ai_pending_actions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No AI module, provider integration, usage logging or consent flow exists.
- **Dependencies:** AI provider key (owner); FR-AI-019 guardrails first
- **Next action:** Phase 4/6.

#### FR-AI-008 — AI product creation from image
- **Priority / phase:** Should Have · Phase 4
- **SRS description:** From a photo and short description, suggest name, category, description, specifications, keywords and tags.
- **Acceptance criteria:** The result is always a draft; unapproved text is not public.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /ai/seller/product-draft
- **Prisma model/table:** ai_usage_logs, ai_pending_actions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No AI module, provider integration, usage logging or consent flow exists.
- **Dependencies:** AI provider key (owner); FR-AI-019 guardrails first
- **Next action:** Phase 4/6.

#### FR-AI-009 — Extract information from labels
- **Priority / phase:** Could Have · Phase 4
- **SRS description:** Read brand, size, weight and dates from product labels.
- **Acceptance criteria:** Extracted fields are visibly marked until confirmed.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /ai/seller/document
- **Prisma model/table:** ai_usage_logs, ai_pending_actions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No AI module, provider integration, usage logging or consent flow exists.
- **Dependencies:** AI provider key (owner); FR-AI-019 guardrails first
- **Next action:** Phase 4/6.

#### FR-AI-010 — Voice-based sales entry
- **Priority / phase:** Must Have · Phase 4
- **SRS description:** Record a sale by voice in Bangla or English, for example "আজকে দোকানে দু ই কেজি চিনি বিক্রি করেছি, প্র তি কেজি ১৪০ টাকা".
- **Acceptance criteria:** Without confirmation no row changes; double tap records one sale.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /ai/seller/actions, POST /ai/actions/{id}/confirm
- **Prisma model/table:** ai_usage_logs, ai_pending_actions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No AI module, provider integration, usage logging or consent flow exists.
- **Dependencies:** AI provider key (owner); FR-AI-019 guardrails first
- **Next action:** Phase 4/6.

#### FR-AI-011 — AI inventory update by text or voice
- **Priority / phase:** Must Have · Phase 4
- **SRS description:** Prepare stock changes, for example "চালের ৫০ কেজি নতু ন স্ট ক যোগ করো".
- **Acceptance criteria:** The movement is marked source AI with the original transcript reference.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /ai/seller/actions
- **Prisma model/table:** ai_usage_logs, ai_pending_actions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No AI module, provider integration, usage logging or consent flow exists.
- **Dependencies:** AI provider key (owner); FR-AI-019 guardrails first
- **Next action:** Phase 4/6.

#### FR-AI-012 — Stock updates from documents
- **Priority / phase:** Could Have · Phase 4
- **SRS description:** Read a photographed supplier invoice to prepare stock additions.
- **Acceptance criteria:** Only ticked lines are applied.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /ai/seller/document
- **Prisma model/table:** ai_usage_logs, ai_pending_actions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No AI module, provider integration, usage logging or consent flow exists.
- **Dependencies:** AI provider key (owner); FR-AI-019 guardrails first
- **Next action:** Phase 4/6.

#### FR-AI-013 — Business insights and low-stock prediction
- **Priority / phase:** Should Have · Phase 6
- **SRS description:** Summarise sales, show inventory insights, predict low stock and analyse product performance.
- **Acceptance criteria:** Figures in the summary equal report figures.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /ai/seller/insights
- **Prisma model/table:** ai_usage_logs, ai_pending_actions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No AI module, provider integration, usage logging or consent flow exists.
- **Dependencies:** AI provider key (owner); FR-AI-019 guardrails first
- **Next action:** Phase 4/6.

#### FR-AI-014 — Generate business reports from a request
- **Priority / phase:** Could Have · Phase 6
- **SRS description:** Ask in natural language for a report.
- **Acceptance criteria:** Output equals the same report run manually.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /ai/seller/report
- **Prisma model/table:** ai_usage_logs, ai_pending_actions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No AI module, provider integration, usage logging or consent flow exists.
- **Dependencies:** AI provider key (owner); FR-AI-019 guardrails first
- **Next action:** Phase 4/6.

#### FR-AI-015 — Platform summaries and business trends
- **Priority / phase:** Could Have · Phase 6
- **SRS description:** Summarise platform performance, sales, seller performance and trends.
- **Acceptance criteria:** Narrative numbers equal computed metrics.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /ai/admin/summary
- **Prisma model/table:** ai_usage_logs, ai_pending_actions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No AI module, provider integration, usage logging or consent flow exists.
- **Dependencies:** AI provider key (owner); FR-AI-019 guardrails first
- **Next action:** Phase 4/6.

#### FR-AI-016 — Suspicious activity, fake product and review assistance
- **Priority / phase:** Should Have · Phase 6
- **SRS description:** Flag possible fraud, fake listings and abusive or fake reviews.
- **Acceptance criteria:** Every flag shows its reason and requires a human decision.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /ai/admin/summary
- **Prisma model/table:** ai_usage_logs, ai_pending_actions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No AI module, provider integration, usage logging or consent flow exists.
- **Dependencies:** AI provider key (owner); FR-AI-019 guardrails first
- **Next action:** Phase 4/6.

#### FR-AI-017 — Complaint categorisation
- **Priority / phase:** Could Have · Phase 6
- **SRS description:** Suggest category and urgency for complaints.
- **Acceptance criteria:** Admin can always override.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /ai/admin/summary
- **Prisma model/table:** ai_usage_logs, ai_pending_actions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No AI module, provider integration, usage logging or consent flow exists.
- **Dependencies:** AI provider key (owner); FR-AI-019 guardrails first
- **Next action:** Phase 4/6.

#### FR-AI-018 — AI product matching assistance
- **Priority / phase:** Should Have · Phase 4
- **SRS description:** Suggest that differently named listings are the same catalogue product.
- **Acceptance criteria:** Conflicting storage, size or condition blocks a suggested merge.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /seller/catalog/suggestions
- **Prisma model/table:** ai_usage_logs, ai_pending_actions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No AI module, provider integration, usage logging or consent flow exists.
- **Dependencies:** AI provider key (owner); FR-AI-019 guardrails first
- **Next action:** Phase 4/6.

#### FR-AI-019 — AI safety, usage limits and logging [Added]
- **Priority / phase:** Must Have · Phase 4
- **SRS description:** Apply per-user and per-plan AI quotas, a monthly budget cap, tool permission checks, confirmations and usage logs.
- **Acceptance criteria:** An over-quota request is refused without calling the provider.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET /me/ai-usage
- **Prisma model/table:** ai_usage_logs, ai_pending_actions
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No AI module, provider integration, usage logging or consent flow exists.
- **Dependencies:** AI provider key (owner); FR-AI-019 guardrails first
- **Next action:** Phase 4/6.


### 6.5 Additional module

#### FR-ADD-001 — Smart product matching
- **Priority / phase:** Must Have · Phase 1
- **SRS description:** Treat listings as equivalent when they share an identifier (GTIN or barcode) or brand, model and key variant attributes, for example "Samsung Galaxy A15", "Samsung A15" and "Galaxy A15 128GB".
- **Acceptance criteria:** A test set of equivalent and non-equivalent names has zero false merges.
- **Status on main:** **IN_PROGRESS** · **Open PRs/branch:** -
- **Frontend:** ListingsManager
- **Backend:** listings.service.ts
- **API:** GET /seller/catalog/match
- **Prisma model/table:** Product, ProductVariant
- **Migration:** 20261216130000_add_catalogue
- **Unit tests:** -
- **Integration/E2E tests:** catalogue.e2e-spec.ts (different products flagged, variants not)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** Match endpoint has no dedicated test; AI matching (FR-AI-018) absent.
- **Dependencies:** -
- **Next action:** Add match tests.

#### FR-ADD-002 — Product price history and trends
- **Priority / phase:** Should Have · Phase 6
- **SRS description:** Show previous and current prices, reductions, increases and trend.
- **Acceptance criteria:** The chart matches recorded changes.
- **Status on main:** **IN_PROGRESS** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** price history written on change
- **API:** SRS: GET /products/{id}/price-history (absent)
- **Prisma model/table:** PriceHistory
- **Migration:** 20261216130000_add_catalogue
- **Unit tests:** -
- **Integration/E2E tests:** catalogue.e2e-spec.ts (history recorded)
- **CI evidence:** merged via the PR #3/#5/#6/#7/#8 integration; CI run id not recorded in the pre-Stage-2 document
- **Missing implementation:** No read API or chart.
- **Dependencies:** -
- **Next action:** Phase 6.

#### FR-ADD-003 — Target price alerts
- **Priority / phase:** Should Have · Phase 6
- **SRS description:** Set a target price and be alerted when reached.
- **Acceptance criteria:** Crossing the target sends one notification.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /me/alerts
- **Prisma model/table:** price_alerts
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** Notifications
- **Next action:** Phase 6.

#### FR-ADD-004 — Expiry management
- **Priority / phase:** Should Have · Phase 2
- **SRS description:** Record manufacturing and expiry dates by batch, alert before expiry, track expired stock and block sale of expired goods.
- **Acceptance criteria:** An expired batch cannot be reserved or sold.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET /seller/expiring
- **Prisma model/table:** stock_batches
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** No batch/expiry model (SRS stock_batches).
- **Dependencies:** -
- **Next action:** Phase 2.

#### FR-ADD-005 — Multi-branch operations
- **Priority / phase:** Should Have · Phase 6
- **SRS description:** Per-branch availability, inventory, pricing, orders and delivery (for example Sylhet, Dhaka, Cumilla), with nearest-branch search.
- **Acceptance criteria:** Selling at one branch does not change another's stock.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** /seller/branches*
- **Prisma model/table:** shop_branches
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** See FR-SEL-005.
- **Dependencies:** FR-SEL-005
- **Next action:** Phase 6.

#### FR-ADD-006 — Promotions and advertising
- **Priority / phase:** Could Have · Phase 6
- **SRS description:** Offer featured products and shops, sponsored results, homepage advertisements and campaigns.
- **Acceptance criteria:** No paid item appears without the label.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /seller/ads, POST /admin/ads/{id}/decision
- **Prisma model/table:** advertisements/loyalty_entries/coupons/referrals
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** Orders
- **Next action:** Phase 6.

#### FR-ADD-007 — Loyalty points and membership
- **Priority / phase:** Could Have · Phase 6
- **SRS description:** Earn and redeem shopping points and loyalty levels under admin rules.
- **Acceptance criteria:** Points ledger balances after earn, redeem, refund and expiry.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET /me/loyalty, PUT /admin/rewards
- **Prisma model/table:** advertisements/loyalty_entries/coupons/referrals
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** Orders
- **Next action:** Phase 6.

#### FR-ADD-008 — Coupons and promotional codes
- **Priority / phase:** Could Have · Phase 6
- **SRS description:** Issue discount coupons, codes and special offers with limits.
- **Acceptance criteria:** Usage limit holds under concurrent use.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /admin/coupons
- **Prisma model/table:** advertisements/loyalty_entries/coupons/referrals
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** Orders
- **Next action:** Phase 6.

#### FR-ADD-009 — Referral rewards
- **Priority / phase:** Could Have · Phase 6
- **SRS description:** Reward a user for referring a new customer.
- **Acceptance criteria:** No reward before a completed order.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** GET /me/referral
- **Prisma model/table:** advertisements/loyalty_entries/coupons/referrals
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** Orders
- **Next action:** Phase 6.

#### FR-ADD-010 — Return dispute escalation and resolution
- **Priority / phase:** Must Have · Phase 3
- **SRS description:** Escalate unresolved returns or order problems to admin and keep a record of every dispute and resolution.
- **Acceptance criteria:** Full timeline is visible to both parties.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** POST /returns/{id}/escalate, POST /disputes/{id}/evidence, POST /admin/disputes/{id}/resolve
- **Prisma model/table:** disputes
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Nothing implemented.
- **Dependencies:** FR-CUS-040
- **Next action:** Phase 3.

#### FR-ADD-011 — Courier API integration
- **Priority / phase:** Won't Have (for now) · Phase 7
- **SRS description:** Automatic booking and tracking with courier companies.
- **Acceptance criteria:** Not part of current acceptance.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** -
- **Prisma model/table:** delivery_information
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Won't Have (version 1); courier API needed.
- **Dependencies:** Courier provider
- **Next action:** Out of scope.

#### FR-ADD-012 — Languages beyond Bangla and English
- **Priority / phase:** Won't Have (for now) · Phase 7
- **SRS description:** Support other languages in interface and AI.
- **Acceptance criteria:** No hard-coded interface text.
- **Status on main:** **NOT_STARTED** · **Open PRs/branch:** -
- **Frontend:** –
- **Backend:** –
- **API:** -
- **Prisma model/table:** -
- **Migration:** –
- **Unit tests:** –
- **Integration/E2E tests:** –
- **CI evidence:** –
- **Missing implementation:** Won't Have (version 1).
- **Dependencies:** -
- **Next action:** Out of scope.


## 7. Non-functional requirement records (56)

| ID | SRS requirement (faithful extract) | Verification method / release | Status | Evidence on main | Missing |
|---|---|---|---|---|---|
| NFR-PERF-01 | Read APIs (details, lists): p95 ≤ 500 ms, p99 ≤ 1.2 s at the server, at 100 requests/second (validate) | k6 load test / P | NOT_STARTED | - | No k6 load test or latency measurement exists. |
| NFR-PERF-02 | Product search and nearby search: p95 ≤ 1.0 s on the reference data set (validate) data | k6 with seeded / P | NOT_STARTED | - | No k6 run with seeded reference data. |
| NFR-PERF-03 | Write APIs (checkout, sale, stock): p95 ≤ 1.5 s excluding gateway time (validate) | k6 / P | NOT_STARTED | - | No write-API load test (100-way reservation e2e checks correctness, not latency). |
| NFR-PERF-04 | Public pages: Largest Contentful Paint ≤ 2.5 s, Interaction to Next Paint ≤ 200 ms, layout shift ≤ 0.1 on a mid-range Android phone over 4G                                                  data | Lighthouse, field / D, P | NOT_STARTED | - | No Lighthouse/field measurement. |
| NFR-PERF-05 | Lists are paginated, default 20 and maximum 100 items; no unbounded query | API tests / D, P | IN_PROGRESS | Search, nearby (max radius 100) and offline-sales lists are paginated. | GET /admin/users on main returns all users unpaginated; no API test enforces default 20 / max 100 across lists. |
| NFR-PERF-06 | AI text answer: first visible response p95 ≤ 4 s, hard timeout 20 s then fallback (validate) | Timed tests / D, P | NOT_STARTED | - | No AI module. |
| NFR-PERF-07 | Live message and stock update delivery: p95 ≤ 2 s for connected clients (validate) | Socket test / P | NOT_STARTED | - | No Socket.IO gateway. |
| NFR-PERF-08 | Initial JavaScript for a public page ≤ 250 KB compressed (proposed) | Build report / D, P | NOT_STARTED | - | No build-report budget check in CI. |
| NFR-SCAL-01 | Support 200 concurrent active users on one 2 vCPU / 4 GB application server with p95 targets met (validate) | k6 / P | NOT_STARTED | - | No load test. |
| NFR-SCAL-02 | Growth path to 2,000 concurrent users by adding stateless application instances, Redis and a larger database, without redesign (validate)                                                           test | Phase 7 load / P | NOT_STARTED | - | No Redis / multi-instance design work. |
| NFR-SCAL-03 | Application servers keep no session or file state on local disk | Design review / D, P | IN_PROGRESS | Storage sits behind storage.provider.ts. | Only a local-disk implementation exists; reservation expiry runs in an in-process timer. |
| NFR-SCAL-04 | Catalogue of 1,000,000 listings reachable with indexing; a separate search engine is added only if NFR-PERF-02 fails | Load test / P | NOT_STARTED | - | No 1 M-listing load test; pg_trgm indexing exists. |
| NFR-SCAL-05 | REST API is versioned and client-independent so mobile apps can use it | Contract tests / P | IN_PROGRESS | All routes served under /api/v1 (prefix middleware in configure-app.ts). | No contract tests; several implemented paths differ from SRS section 8.4. |
| NFR-AVL-01 | Production availability ≥ 99.5% per month (about 3.6 h downtime), excluding announced maintenance. Free demo hosting has no target                                                            monitor | Uptime / P | NOT_STARTED | - | Production uptime monitoring is not set up (operations). |
| NFR-REL-01 | No confirmed order, payment or stock movement is lost after a success response | Crash tests / P | IN_PROGRESS | Stock changes run in database transactions with idempotency keys. | No crash/fault tests; order and payment paths are not on main. |
| NFR-REL-02 | Payment reconciliation runs every 5 minutes and resolves or flags pending payments older than 15 minutes | Job tests / P | NOT_STARTED | - | No payments. |
| NFR-REL-03 | Incomplete checkouts are expired and their stock released within 2 minutes of the deadline | Job tests / D, P | IN_PROGRESS | In-process interval expires reservations. | Not a durable job; no incomplete-checkout expiry; not multi-instance safe. |
| NFR-REL-04 | Failure of AI, maps, SMS or email does not stop browsing, ordering with COD or recording sales | Fault injection / D, P | IN_PROGRESS | Email OTP failures are reported rather than hidden (auth.service.spec.ts). | No fault-injection tests for maps/SMS/AI. |
| NFR-REL-05 | Background jobs retry with exponential backoff and move to a failed queue after 5 attempts | Job tests / P | NOT_STARTED | - | No job queue, backoff or failed queue. |
| NFR-REL-06 | Each notification records queued, sent, failed or read state check | Database / P | NOT_STARTED | - | No notification model. |
| NFR-BCK-01 | Automated daily database backup, encrypted, kept 30 days, copied outside the database provider | Job log / P | NOT_STARTED | - | Operations: Supabase backup configuration and off-provider copy not evidenced. |
| NFR-BCK-02 | Recovery point objective ≤ 24 h at launch and ≤ 1 h once orders are paid online (point-in-time recovery) | Restore drill / P | NOT_STARTED | - | Operations: point-in-time recovery not evidenced. |
| NFR-BCK-03 | Recovery time objective ≤ 4 h; restore tested every quarter | Restore drill / P | NOT_STARTED | - | Operations: no restore drill. |
| NFR-DB-01 | Zero overselling: 0 ≤ reserved ≤ on_hand enforced by database constraints | Concurrency test / D, P | VERIFIED | CHECK "Inventory_quantities_valid" (onHand >= 0, reserved >= 0, reserved <= onHand) in 20261216130000_add_catalogue; test/inventory.e2e-spec.ts "serializes 100 concurrent reservations for 10 available units without overselling". | - |
| NFR-DB-02 | Checkout, payment confirmation, stock change and ledger posting each run in one database transaction                                                                           tests | Code review, fault / D, P | IN_PROGRESS | Reservation and offline-sale writes are transactional. | Checkout/payment/ledger transaction exists only in PR #35 (CI failing); no payment or ledger. |
| NFR-DB-03 | Money is stored as NUMERIC(12,2), never floating point | Schema check / D, P | PARTIALLY_VERIFIED | All money columns in schema.prisma are Decimal (12,2)/(14,2); no Float fields. | No automated schema check in CI. |
| NFR-DB-04 | A nightly job checks stock against movement totals and ledger balances and alerts on any difference | Job test / P | NOT_STARTED | - | No nightly reconciliation job. |
| NFR-DB-05 | Schema changes only through versioned migrations | CI check / D, P | PARTIALLY_VERIFIED | Versioned migrations; CI runs migrate deploy, migrate status and a drift capture on a disposable database. | Supabase project has no _prisma_migrations table (owner reconciliation required); migration ordering risk in PR #31. |
| NFR-SEC-01 | All traffic over HTTPS (TLS 1.2+) with HSTS | Scan / D, P | IN_PROGRESS | Vercel/Supabase provide TLS. | API sets no HSTS header; not scanned. |
| NFR-SEC-02 | Passwords hashed with Argon2id; no secret in source code or logs | Review, secret scan / D, P | PARTIALLY_VERIFIED | Argon2id via @node-rs/argon2; .env.example holds placeholders only. | No secret-scan step in CI; log redaction not evidenced. |
| NFR-SEC-03 | Every non-public endpoint enforces authentication, role and ownership matrix | Authorisation test / D, P | IN_PROGRESS | AuthGuard/RolesGuard plus per-route @Roles; ownership checks in services; tests on cross-seller access. | No authorization-matrix test; all /admin/* routes lack MFA on main; GET /auth/admin-test still exposed. |
| NFR-SEC-04 | Rate limits as in Section 12.10 | API tests / D, P | PARTIALLY_VERIFIED | Login (423/429 + Retry-After), password forgot/reset (202/204/410/429; IP checked before account), shared SMS OTP 5/hr across PHONE/PHONE_CHANGE, opt-in RateLimitGuard (RATE_LIMIT_ENABLED=0 default) with explicit SRS §12.10 PUBLIC_READ (120/min/IP, incl. POST /compare) and USER_WRITE (60/min/verified user), EXEMPT health/auth routes, plus Owner-approved extension (not SRS §12.10) for PROTECTED_GET (120/min/user; 120/min/IP fallback for unauth/forged/revoked). Unit and route-coverage tests pass. See docs/RATE_LIMITING.md. | Daily SMS cap (no numeric SRS value), anonymous-write policy, Messages/AI routes, Vercel TRUST_PROXY preview verification, and PostGIS-enabled E2E/CI run remain open/blocked. Production enforcement disabled. |
| NFR-SEC-05 | No unresolved high or critical finding from dependency audit and OWASP ZAP baseline before release | CI report / P | IN_PROGRESS | CI has a dependency security audit step. | No OWASP ZAP baseline; last audit result not re-run in Stage 2. |
| NFR-PRV-01 | Collect only needed data; record consent with version and time | Data inventory / D, P | PARTIALLY_VERIFIED | ConsentRecord stores policy version and time. | No data inventory document. |
| NFR-PRV-02 | Personal data export or closure request completed within 30 days (proposed) | Process test / P | NOT_STARTED | - | No export/closure endpoints. |
| NFR-PRV-03 | No phone, email, address, NID or payment data is sent to an AI provider | Payload tests / D, P | NOT_STARTED | - | No AI provider integration; payload tests impossible yet. |
| NFR-USE-01 | 8 of 10 first-time shop owners add a product and record a sale without help | Usability test / P | NOT_STARTED | - | No usability study. |
| NFR-USE-02 | Common seller tasks (record sale, add stock) take ≤ 4 taps after opening the dashboard, excluding typing | Walkthrough / D, P | NOT_STARTED | - | No tap-count walkthrough. |
| NFR-USE-03 | Every error message says what happened and what to do next, in the chosen language | Review / D, P | IN_PROGRESS | Bilingual error strings in web messages. | Server error messages are English-only in several modules. |
| NFR-ACC-01 | WCAG 2.2 level AA for customer and seller core journeys screen-reader test | axe checks and manual keyboard and / P | NOT_STARTED | - | No axe checks or screen-reader testing in the repository. |
| NFR-ACC-02 | Touch targets ≥ 44 × 44 px; contrast ≥ 4.5:1 for body text; usable at 200% zoom | Manual test / D, P | IN_PROGRESS | Playwright viewport tests (ui-responsive.spec.ts) and shared focus styles. | No contrast/200 % zoom evidence. |
| NFR-ACC-03 | Voice features always have a typed alternative | Test / D, P | NOT_STARTED | - | No voice features yet. |
| NFR-LOC-01 | 100% of interface strings come from Bangla and English translation files; language switch without losing the page | Lint, test / D, P | IN_PROGRESS | messages/en.json and bn.json with LocaleProvider. | Some screens still inline Bangla/English strings (for example the homepage on main). |
| NFR-LOC-02 | Bangla renders correctly (conjuncts, ৳, Bangla digits where chosen); times shown in Asia/Dhaka; stored in UTC | Visual test / D, P | IN_PROGRESS | Asia/Dhaka logic covered by branch-hours.spec.ts and dhaka-time.test.ts. | No visual Bangla conjunct test. |
| NFR-COMP-01 | Works on current and previous two versions of major browsers; layouts from 360 px to 1920 px                                                                                           matrix | Playwright / D, P | IN_PROGRESS | ui-responsive.spec.ts and per-feature viewport tests. | Not run on 1920 px or on multiple browsers. |
| NFR-COMP-02 | Voice and location features degrade gracefully where unsupported | Test / D, P | IN_PROGRESS | Map failure falls back to the list. | No test for voice (absent). |
| NFR-IMG-01 | Upload limit 5 MB per image; server creates WebP sizes of about 320, 800 and 1600 px; thumbnails typically ≤ 60 KB | Tests / D, P | IN_PROGRESS | 5 MB limit, content-based type check, metadata stripped. | 320/800/1600 px WebP derivatives are not generated. |
| NFR-IMG-02 | Images served from object storage through a CDN; private documents only by signed URLs valid ≤ 10 minutes | Tests / D, P | IN_PROGRESS | Private documents served through short-lived tokens. | Local disk only; no object storage/CDN; token TTL <= 10 min not confirmed in tests. |
| NFR-MNT-01 | TypeScript strict mode; lint and type check pass before merge | CI / D, P | VERIFIED | strict: true in both tsconfigs; CI runs typecheck, test typecheck and lint for API and web. | - |
| NFR-MNT-02 | Modules communicate through public service interfaces only; no cross-module table writes review | Lint rule, / D, P | NOT_STARTED | - | No module-boundary lint rule. |
| NFR-MNT-03 | Unit test line coverage ≥ 80% for inventory, order, payment and commission logic; ≥ 60% overall (proposed)                                                                             report | Coverage / P | NOT_STARTED | - | No coverage configuration or threshold. |
| NFR-MNT-04 | A new developer can run the system locally in ≤ 30 minutes from the README | Trial / D, P | NOT_STARTED | - | README setup time not trialled. |
| NFR-ERR-01 | All API errors use one format with code, message and request ID; no stack traces to clients | API tests / D, P | NOT_STARTED | - | Default Nest error shape; no request ID or error code. |
| NFR-LOG-01 | Structured JSON logs with request ID; passwords, tokens and OTPs redacted | Log review / D, P | NOT_STARTED | - | No structured logger or request IDs. |
| NFR-LOG-02 | Application logs kept 30 days; audit logs per FR-ADM-025 | Config / P | NOT_STARTED | - | No log retention configuration. |
| NFR-MON-01 | Alerts within 5 minutes for service down, error rate > 2% for 5 minutes, failed backups, payment mismatches and 80% of AI budget Python, PHP                        validation types Vue/Nuxt                           handling built in. Vite is simpler but weak for search engines Material UI handlers, Django, Laravel          tidy. Express is easier on day one but leaves structure to the developer. Django and Laravel are good but add a second language hosted services attributes Google Places Drizzle is a good alternative hosted models                      development), behind an internal interface so it can be replaced Supabase Storage, local disk Firebase, Clerk                    well-tested libraries, not home-made cryptography data, Google Maps, Barikoi         provider for production shurjoPay, direct bKash connects shared schemas                                                 runtime input, so Zod or DTO validation is still needed calls the REST API and                                         patches, so keep updated Socket.IO. Holds no business rules connects updates                                                     adapter when scaled out                Events free and paid tiers       needed access reconciliation, alerts, emails                              polling keeps "scale-to-zero" databases awake Socket.IO adapter                 plans vary image and audio understanding     pay per token in          restriction, free-tier data used for production                training processed by the browser vendor sharp resizes them in the API     per GB                    payment card be paid                   guarantee                              Google Maps cards, banking                    transaction fees                                                 shurjoPay paid per message message fee                                                 home screen                            Messaging Figure 6.3 Order and payment workflow Figure 6.4 Unified inventory Figure 6.5 Production deployment (version 1) Figure 6.6 Customer workflow Figure 6.7 Seller workflow Figure 6.8 Administrator workflow | Alert drill / P | NOT_STARTED | - | No alerting. |

## 8. Database requirement coverage (83 tables)

| SRS table | Area | Main Prisma model | Open-PR model | Note |
|---|---|---|---|---|
| users | Identity | User | – |  |
| user_roles | Identity | UserRole | – |  |
| sessions | Identity | UserSession | – |  |
| verification_codes | Identity | VerificationCode | – |  |
| mfa_secrets | Identity | – | #31 AdminMfa |  |
| consents | Identity | ConsentRecord | – |  |
| customer_profiles | Identity | CustomerProfile | – |  |
| addresses | Identity | CustomerAddress | – |  |
| files | Platform | StoredFile | – |  |
| seller_profiles | Business | SellerProfile | – |  |
| business_verifications | Business | BusinessVerification | – |  |
| verification_documents | Business | VerificationDocument | – |  |
| shops | Business | Shop | – |  |
| shop_media | Business | – | – | listed in 7.4 only; no model |
| shop_branches | Business | ShopBranch | – |  |
| branch_hours | Business | BranchOpeningHour | – |  |
| branch_special_days | Business | BranchClosure | – |  |
| categories | Catalogue | Category | – |  |
| brands | Catalogue | Brand | – |  |
| attributes | Catalogue | Attribute | – |  |
| products | Catalogue | Product | – |  |
| product_variants | Catalogue | ProductVariant | – |  |
| synonyms | Catalogue | Synonym | – |  |
| listings | Listing | Listing | – |  |
| product_images | Listing | ListingMedia | – |  |
| price_history | Listing | PriceHistory | – |  |
| offers | Listing | – | – | NOT_STARTED |
| offer_listings | Listing | – | – | NOT_STARTED |
| inventories | Inventory | Inventory | – |  |
| stock_batches | Inventory | – | – | NOT_STARTED |
| stock_movements | Inventory | StockMovement | – |  |
| offline_sales | Sales | OfflineSale | – |  |
| offline_sale_items | Sales | OfflineSaleLine | – |  |
| expenses | Sales | – | – | NOT_STARTED |
| carts | Orders | Cart | – |  |
| cart_items | Orders | CartItem | – |  |
| checkouts | Orders | – | #35 CustomerOrder; #36 Checkout | non-canonical candidates; canonical design pending (D1/D4) |
| orders | Orders | – | #35 SellerOrder; #36 SellerOrder | non-canonical (`SellerOrder` violates D1); canonical `Order` → `orders` pending |
| order_items | Orders | – | #35 OrderItem; #36 OrderItem | candidates; canonical `OrderItem` → `order_items` with branch consistency pending (D2) |
| order_status_history | Orders | – | – | not in any PR |
| delivery_information | Orders | – | – | NOT_STARTED |
| delivery_zones | Orders | DeliveryZone | – |  |
| listing_delivery_rules | Orders | InventoryDeliveryException | – | partial equivalent |
| pre_orders | Orders | – | – | NOT_STARTED |
| payments | Finance | – | – | NOT_STARTED |
| payment_events | Finance | – | – | NOT_STARTED |
| transactions | Finance | – | – | NOT_STARTED |
| refunds | Finance | – | – | NOT_STARTED |
| return_requests | Orders | – | – | NOT_STARTED |
| disputes | Moderation | – | – | NOT_STARTED |
| commission_rules | Finance | – | – | NOT_STARTED |
| commissions | Finance | – | – | NOT_STARTED |
| seller_payouts | Finance | – | – | NOT_STARTED |
| subscription_plans | Subscription | – | – | NOT_STARTED |
| subscriptions | Subscription | – | – | NOT_STARTED |
| entitlement_overrides | Subscription | – | – | NOT_STARTED |
| favorite_lists | Engagement | – | – | NOT_STARTED |
| favorites | Engagement | – | – | NOT_STARTED |
| price_alerts | Engagement | – | – | NOT_STARTED |
| reviews | Engagement | – | – | NOT_STARTED |
| review_images | Engagement | – | – | NOT_STARTED |
| conversations | Communication | – | – | NOT_STARTED |
| messages | Communication | – | – | NOT_STARTED |
| user_blocks | Communication | – | – | NOT_STARTED |
| notifications | Communication | – | – | NOT_STARTED |
| notification_deliveries | Communication | – | – | NOT_STARTED |
| push_subscriptions | Communication | – | – | NOT_STARTED |
| complaints | Moderation | – | – | NOT_STARTED |
| complaint_evidence | Moderation | – | – | NOT_STARTED |
| moderation_actions | Moderation | – | – | NOT_STARTED |
| audit_logs | Platform | AuditLog | – |  |
| login_events | Platform | – | – | LoginAttempt holds lockout counters, not login history |
| advertisements | Engagement | – | – | NOT_STARTED |
| coupons | Engagement | – | – | NOT_STARTED |
| coupon_redemptions | Engagement | – | – | NOT_STARTED |
| loyalty_entries | Engagement | – | – | NOT_STARTED |
| referrals | Engagement | – | – | NOT_STARTED |
| content_blocks | Platform | – | – | NOT_STARTED |
| platform_settings | Platform | – | – | NOT_STARTED |
| ai_pending_actions | AI | – | – | NOT_STARTED |
| ai_usage_logs | AI | – | – | NOT_STARTED |
| report_summaries | Platform | – | – | NOT_STARTED |
| api_keys | Platform | – | – | NOT_STARTED |

Extra models on `main` with no SRS table: `LoginAttempt` (lockout counters), `InventoryReservation`, `BranchDeliverySettings`. These are acceptable extensions but must be reconciled with the SRS data model (see gap analysis).

## 9. API requirement coverage (200 endpoints)

Class: EXACT_MAIN = same method and path shape on `main`; EQUIVALENT_MAIN = implemented on `main` under a different path/contract; PR_ONLY_* = only in an open PR; MISSING = nowhere.

| SRS section | Method | Path | Auth | Class | Where / equivalent |
|---|---|---|---|---|---|
| 8.4.1 | POST | `/auth/register` | PUB | EXACT_MAIN | – |
| 8.4.1 | POST | `/auth/otp/send` | PUB | EQUIVALENT_MAIN | POST /auth/resend-otp |
| 8.4.1 | POST | `/auth/otp/verify` | PUB | EQUIVALENT_MAIN | POST /auth/verify-otp |
| 8.4.1 | POST | `/auth/login` | PUB | EXACT_MAIN | – |
| 8.4.1 | POST | `/auth/refresh` | PUB | EXACT_MAIN | – |
| 8.4.1 | POST | `/auth/logout` | AUTH | EXACT_MAIN | – |
| 8.4.1 | POST | `/auth/password/forgot` | PUB | EXACT_MAIN | – |
| 8.4.1 | POST | `/auth/password/reset` | PUB | EXACT_MAIN | – |
| 8.4.1 | PATCH | `/me/password` | AUTH | EQUIVALENT_MAIN | POST /auth/password/change |
| 8.4.1 | GET | `/me` | AUTH | EQUIVALENT_MAIN | GET /auth/me + GET /customer/profile |
| 8.4.1 | PATCH | `/me` | AUTH | EQUIVALENT_MAIN | PATCH /customer/profile |
| 8.4.1 | GET | `/me/sessions` | AUTH | EQUIVALENT_MAIN | GET /auth/sessions |
| 8.4.1 | DELETE | `/me/sessions/{id}` | AUTH | EQUIVALENT_MAIN | DELETE /auth/sessions/:id |
| 8.4.1 | GET | `/me/data-export` | AUTH | MISSING | – |
| 8.4.1 | POST | `/me/close-account` | AUTH | MISSING | – |
| 8.4.1 | GET | `/me/addresses` | CUS | EXACT_MAIN | – |
| 8.4.1 | POST | `/me/addresses` | CUS | EXACT_MAIN | – |
| 8.4.1 | PATCH | `/me/addresses/{id}` | CUS | EXACT_MAIN | – |
| 8.4.1 | DELETE | `/me/addresses/{id}` | CUS | EXACT_MAIN | – |
| 8.4.2 | POST | `/uploads` | AUTH | EXACT_MAIN | – |
| 8.4.2 | POST | `/uploads/{id}/complete` | AUTH | EQUIVALENT_MAIN | PUT /uploads/:id/content |
| 8.4.3 | GET | `/search/products` | PUB | EXACT_MAIN | – |
| 8.4.3 | GET | `/search/suggest` | PUB | MISSING | – |
| 8.4.3 | GET | `/categories` | PUB | EXACT_MAIN | – |
| 8.4.3 | GET | `/brands` | PUB | EXACT_MAIN | – |
| 8.4.3 | GET | `/products/{id}` | PUB | EXACT_MAIN | – |
| 8.4.3 | GET | `/products/{id}/offers` | PUB | EXACT_MAIN | – |
| 8.4.3 | POST | `/compare` | PUB | EXACT_MAIN | – |
| 8.4.3 | GET | `/products/{id}/price-history` | PUB | MISSING | – |
| 8.4.3 | GET | `/shops/nearby` | PUB | EXACT_MAIN | – |
| 8.4.3 | GET | `/shops/{slug}` | PUB | EXACT_MAIN | – |
| 8.4.3 | GET | `/shops/{id}/listings` | PUB | MISSING | – |
| 8.4.3 | GET | `/products/{id}/reviews` | PUB | MISSING | – |
| 8.4.3 | GET | `/shops/{id}/reviews` | PUB | MISSING | – |
| 8.4.4 | GET | `/me/favorites` | CUS | MISSING | – |
| 8.4.4 | POST | `/me/favorites` | CUS | MISSING | – |
| 8.4.4 | DELETE | `/me/favorites/{id}` | CUS | MISSING | – |
| 8.4.4 | GET | `/me/favorite-lists` | CUS | MISSING | – |
| 8.4.4 | POST | `/me/favorite-lists` | CUS | MISSING | – |
| 8.4.4 | PATCH | `/me/favorite-lists/{id}` | CUS | MISSING | – |
| 8.4.4 | DELETE | `/me/favorite-lists/{id}` | CUS | MISSING | – |
| 8.4.4 | POST | `/me/alerts` | CUS | MISSING | – |
| 8.4.4 | DELETE | `/me/alerts/{id}` | CUS | MISSING | – |
| 8.4.4 | POST | `/order-items/{id}/review` | CUS | MISSING | – |
| 8.4.4 | PATCH | `/reviews/{id}` | CUS | MISSING | – |
| 8.4.4 | POST | `/reports` | AUTH | MISSING | – |
| 8.4.4 | GET | `/me/reports` | AUTH | MISSING | – |
| 8.4.4 | GET | `/me/loyalty` | CUS | MISSING | – |
| 8.4.4 | GET | `/me/referral` | CUS | MISSING | – |
| 8.4.5 | GET | `/me/cart` | CUS | EXACT_MAIN | – |
| 8.4.5 | POST | `/me/cart/items` | CUS | EXACT_MAIN | – |
| 8.4.5 | PATCH | `/me/cart/items/{id}` | CUS | EXACT_MAIN | – |
| 8.4.5 | DELETE | `/me/cart/items/{id}` | CUS | EXACT_MAIN | – |
| 8.4.5 | POST | `/checkouts/quote` | CUS | PR_ONLY_EQUIVALENT | #35 POST /me/orders (no confirmGrandTotal) |
| 8.4.5 | POST | `/checkouts` | CUS | PR_ONLY_EQUIVALENT | #35 POST /me/orders |
| 8.4.5 | GET | `/me/orders` | CUS | PR_ONLY_EXACT | #35 |
| 8.4.5 | GET | `/orders/{id}` | CUS, SEL | PR_ONLY_EQUIVALENT | #35 GET /me/orders/:id |
| 8.4.5 | POST | `/orders/{id}/cancel` | CUS, SEL | PR_ONLY_EQUIVALENT | #35 POST /me/orders/:id/seller-orders/:sid/cancel (customer only) |
| 8.4.5 | POST | `/order-items/{id}/return` | CUS | MISSING | – |
| 8.4.5 | POST | `/returns/{id}/escalate` | CUS | MISSING | – |
| 8.4.5 | POST | `/disputes/{id}/evidence` | CUS, SEL | MISSING | – |
| 8.4.5 | POST | `/pre-orders` | CUS | MISSING | – |
| 8.4.5 | GET | `/me/pre-orders` | CUS | MISSING | – |
| 8.4.5 | POST | `/pre-orders/{id}/cancel` | CUS | MISSING | – |
| 8.4.6 | GET | `/conversations` | CUS, SEL | MISSING | – |
| 8.4.6 | POST | `/conversations` | CUS | MISSING | – |
| 8.4.6 | GET | `/conversations/{id}/messages` | CUS, SEL | MISSING | – |
| 8.4.6 | POST | `/conversations/{id}/messages` | CUS, SEL | MISSING | – |
| 8.4.6 | POST | `/conversations/{id}/read` | CUS, SEL | MISSING | – |
| 8.4.6 | POST | `/blocks` | AUTH | MISSING | – |
| 8.4.6 | DELETE | `/blocks/{userId}` | AUTH | MISSING | – |
| 8.4.6 | GET | `/notifications` | AUTH | MISSING | – |
| 8.4.6 | POST | `/notifications/read` | AUTH | MISSING | – |
| 8.4.6 | PATCH | `/me/notification-preferences` | AUTH | MISSING | – |
| 8.4.6 | POST | `/me/push-subscriptions` | AUTH | MISSING | – |
| 8.4.7 | POST | `/seller/business` | AUTH | EXACT_MAIN | – |
| 8.4.7 | GET | `/seller/business` | SEL | EXACT_MAIN | – |
| 8.4.7 | PATCH | `/seller/business` | SEL | MISSING | – |
| 8.4.7 | POST | `/seller/verification` | SEL | EXACT_MAIN | – |
| 8.4.7 | GET | `/seller/verification` | SEL | EXACT_MAIN | – |
| 8.4.7 | GET | `/seller/branches` | SEL | MISSING | – |
| 8.4.7 | POST | `/seller/branches` | SEL | MISSING | – |
| 8.4.7 | PATCH | `/seller/branches/{id}` | SEL | MISSING | – |
| 8.4.7 | PUT | `/seller/branches/{id}/hours` | SEL | EQUIVALENT_MAIN | PATCH /seller/business/branches/:id/schedule |
| 8.4.7 | PUT | `/seller/branches/{id}/delivery` | SEL | EQUIVALENT_MAIN | PATCH /seller/business/branches/:id/delivery-settings |
| 8.4.7 | PATCH | `/seller/shop/theme` | SEL | MISSING | – |
| 8.4.8 | GET | `/seller/catalog/match` | SEL | EXACT_MAIN | – |
| 8.4.8 | POST | `/seller/catalog/suggestions` | SEL | MISSING | – |
| 8.4.8 | GET | `/seller/listings` | SEL | EXACT_MAIN | – |
| 8.4.8 | POST | `/seller/listings` | SEL | EXACT_MAIN | – |
| 8.4.8 | PATCH | `/seller/listings/{id}` | SEL | EXACT_MAIN | – |
| 8.4.8 | POST | `/seller/listings/{id}/status` | SEL | EXACT_MAIN | – |
| 8.4.8 | DELETE | `/seller/listings/{id}` | SEL | EXACT_MAIN | – |
| 8.4.8 | PUT | `/seller/listings/{id}/delivery` | SEL | MISSING | – |
| 8.4.8 | GET | `/seller/inventory` | SEL | EXACT_MAIN | – |
| 8.4.8 | POST | `/seller/inventory/{id}/adjust` | SEL | EQUIVALENT_MAIN | POST /seller/inventory/adjust |
| 8.4.8 | POST | `/seller/inventory/{id}/write-off` | SEL | EQUIVALENT_MAIN | POST /seller/inventory/write-off |
| 8.4.8 | GET | `/seller/inventory/{id}/movements` | SEL | EXACT_MAIN | – |
| 8.4.8 | GET | `/seller/expiring` | SEL | MISSING | – |
| 8.4.8 | POST | `/seller/imports` | SEL | MISSING | – |
| 8.4.8 | POST | `/seller/imports/{id}/apply` | SEL | MISSING | – |
| 8.4.9 | POST | `/seller/offline-sales` | SEL | EQUIVALENT_MAIN | POST /seller/inventory/offline-sales |
| 8.4.9 | GET | `/seller/sales` | SEL | EQUIVALENT_MAIN | GET /seller/inventory/offline-sales (offline only) |
| 8.4.9 | POST | `/seller/offline-sales/{id}/void` | SEL | EQUIVALENT_MAIN | PATCH /seller/inventory/offline-sales/:id/void |
| 8.4.9 | POST | `/seller/offers` | SEL | MISSING | – |
| 8.4.9 | PATCH | `/seller/offers/{id}` | SEL | MISSING | – |
| 8.4.9 | GET | `/seller/orders` | SEL | MISSING | – |
| 8.4.9 | POST | `/seller/orders/{id}/accept` | SEL | MISSING | – |
| 8.4.9 | POST | `/seller/orders/{id}/reject` | SEL | MISSING | – |
| 8.4.9 | POST | `/seller/orders/{id}/status` | SEL | MISSING | – |
| 8.4.9 | POST | `/seller/orders/{id}/cod-received` | SEL | PR_ONLY_EQUIVALENT | #35 POST /seller/orders/:id/cod-collection |
| 8.4.9 | POST | `/seller/returns/{id}/decision` | SEL | MISSING | – |
| 8.4.9 | POST | `/seller/returns/{id}/received` | SEL | MISSING | – |
| 8.4.9 | POST | `/seller/pre-orders/{id}/status` | SEL | MISSING | – |
| 8.4.9 | GET | `/seller/customers` | SEL | MISSING | – |
| 8.4.9 | GET | `/seller/dashboard` | SEL | PR_ONLY_EQUIVALENT | #38 GET /seller/business/dashboard |
| 8.4.9 | GET | `/seller/reports/{type}` | SEL | MISSING | – |
| 8.4.9 | POST | `/seller/reports/{type}/export` | SEL | MISSING | – |
| 8.4.9 | GET | `/seller/exports/{id}` | SEL | MISSING | – |
| 8.4.9 | POST | `/seller/expenses` | SEL | MISSING | – |
| 8.4.9 | GET | `/seller/expenses` | SEL | MISSING | – |
| 8.4.9 | POST | `/seller/reviews/{id}/reply` | SEL | MISSING | – |
| 8.4.9 | GET | `/seller/reviews` | SEL | MISSING | – |
| 8.4.9 | POST | `/seller/ads` | SEL | MISSING | – |
| 8.4.9 | POST | `/seller/api-keys` | SEL | MISSING | – |
| 8.4.9 | DELETE | `/seller/api-keys/{id}` | SEL | MISSING | – |
| 8.4.9 | POST | `/integrations/pos/sales` | API key | MISSING | – |
| 8.4.9 | GET | `/integrations/pos/stock` | API key | MISSING | – |
| 8.4.10 | GET | `/plans` | PUB | MISSING | – |
| 8.4.10 | GET | `/seller/subscription` | SEL | MISSING | – |
| 8.4.10 | POST | `/seller/subscription/checkout` | SEL | MISSING | – |
| 8.4.10 | POST | `/seller/subscription/cancel` | SEL | MISSING | – |
| 8.4.10 | GET | `/seller/payouts` | SEL | MISSING | – |
| 8.4.10 | POST | `/payments/{checkoutId}/retry` | CUS | MISSING | – |
| 8.4.10 | GET | `/me/payments` | CUS, SEL | MISSING | – |
| 8.4.10 | GET | `/payments/{id}/receipt` | CUS, SEL | MISSING | – |
| 8.4.10 | GET | `/refunds/{id}` | CUS, SEL | MISSING | – |
| 8.4.10 | POST | `/webhooks/sslcommerz/ipn` | SYS | MISSING | – |
| 8.4.10 | POST | `/payments/return/{result}` | PUB | MISSING | – |
| 8.4.11 | POST | `/ai/assistant/messages` | CUS | MISSING | – |
| 8.4.11 | POST | `/ai/search/parse` | PUB | MISSING | – |
| 8.4.11 | POST | `/ai/transcribe` | AUTH | MISSING | – |
| 8.4.11 | POST | `/ai/search/image` | CUS | MISSING | – |
| 8.4.11 | POST | `/ai/reviews/summary` | PUB | MISSING | – |
| 8.4.11 | POST | `/ai/seller/product-draft` | SEL | MISSING | – |
| 8.4.11 | POST | `/ai/seller/actions` | SEL | MISSING | – |
| 8.4.11 | POST | `/ai/actions/{id}/confirm` | SEL | MISSING | – |
| 8.4.11 | DELETE | `/ai/actions/{id}` | SEL | MISSING | – |
| 8.4.11 | POST | `/ai/seller/document` | SEL | MISSING | – |
| 8.4.11 | POST | `/ai/seller/insights` | SEL | MISSING | – |
| 8.4.11 | POST | `/ai/seller/report` | SEL | MISSING | – |
| 8.4.11 | POST | `/ai/admin/summary` | ADM | MISSING | – |
| 8.4.11 | GET | `/me/ai-usage` | AUTH | MISSING | – |
| 8.4.12 | POST | `/admin/auth/login` | PUB | PR_ONLY_EXACT | #31 |
| 8.4.12 | POST | `/admin/auth/mfa` | PUB | PR_ONLY_EQUIVALENT | #31 POST /admin/auth/mfa/verify |
| 8.4.12 | GET | `/admin/dashboard` | ADM | PR_ONLY_EXACT | #31 |
| 8.4.12 | GET | `/admin/customers` | ADM | PR_ONLY_EQUIVALENT | #31 GET /admin/customers (verify route) |
| 8.4.12 | GET | `/admin/customers/{id}` | ADM | PR_ONLY_EXACT | #31 |
| 8.4.12 | GET | `/admin/sellers` | ADM | MISSING | – |
| 8.4.12 | GET | `/admin/sellers/{id}` | ADM | MISSING | – |
| 8.4.12 | GET | `/admin/sellers/top` | ADM | MISSING | – |
| 8.4.12 | POST | `/admin/users/{id}/status` | ADM | PR_ONLY_EQUIVALENT | #31 PATCH /admin/users/:id/status |
| 8.4.12 | GET | `/admin/verifications` | ADM | EXACT_MAIN | – |
| 8.4.12 | POST | `/admin/verifications/{id}/decision` | ADM | EXACT_MAIN | – |
| 8.4.12 | POST | `/admin/categories` | ADM | EXACT_MAIN | – |
| 8.4.12 | PATCH | `/admin/categories/{id}` | ADM | EXACT_MAIN | – |
| 8.4.12 | DELETE | `/admin/categories/{id}` | ADM | EXACT_MAIN | – |
| 8.4.12 | POST | `/admin/brands` | ADM | EXACT_MAIN | – |
| 8.4.12 | PUT | `/admin/categories/{id}/attributes` | ADM | EXACT_MAIN | – |
| 8.4.12 | GET | `/admin/catalog/suggestions` | ADM | MISSING | – |
| 8.4.12 | POST | `/admin/catalog/suggestions/{id}/decision` | ADM | MISSING | – |
| 8.4.12 | POST | `/admin/listings/{id}/status` | ADM | MISSING | – |
| 8.4.12 | GET | `/admin/complaints` | ADM | MISSING | – |
| 8.4.12 | PATCH | `/admin/complaints/{id}` | ADM | MISSING | – |
| 8.4.12 | POST | `/admin/reviews/{id}/hide` | ADM | MISSING | – |
| 8.4.12 | GET | `/admin/conversations/{id}` | ADM | MISSING | – |
| 8.4.12 | POST | `/admin/disputes/{id}/resolve` | ADM | MISSING | – |
| 8.4.12 | POST | `/admin/plans` | ADM | MISSING | – |
| 8.4.12 | PATCH | `/admin/plans/{id}` | ADM | MISSING | – |
| 8.4.12 | GET | `/admin/subscriptions` | ADM | MISSING | – |
| 8.4.12 | POST | `/admin/sellers/{id}/overrides` | ADM | MISSING | – |
| 8.4.12 | GET | `/admin/payments` | ADM | MISSING | – |
| 8.4.12 | POST | `/admin/payments/{id}/reconcile` | ADM | MISSING | – |
| 8.4.12 | POST | `/admin/refunds` | ADM | MISSING | – |
| 8.4.12 | GET | `/admin/reports/finance` | ADM | MISSING | – |
| 8.4.12 | POST | `/admin/commission-rules` | ADM | MISSING | – |
| 8.4.12 | GET | `/admin/commission-rules` | ADM | MISSING | – |
| 8.4.12 | POST | `/admin/payouts/generate` | ADM | MISSING | – |
| 8.4.12 | POST | `/admin/payouts/{id}/status` | ADM | MISSING | – |
| 8.4.12 | GET | `/admin/content` | ADM | MISSING | – |
| 8.4.12 | PUT | `/admin/content/{key}` | ADM | MISSING | – |
| 8.4.12 | PATCH | `/admin/settings` | ADM | MISSING | – |
| 8.4.12 | POST | `/admin/announcements` | ADM | MISSING | – |
| 8.4.12 | POST | `/admin/ads/{id}/decision` | ADM | MISSING | – |
| 8.4.12 | PUT | `/admin/rewards` | ADM | MISSING | – |
| 8.4.12 | POST | `/admin/coupons` | ADM | MISSING | – |
| 8.4.12 | GET | `/admin/audit-logs` | ADM | PR_ONLY_EXACT | #31 |
| 8.4.12 | GET | `/admin/login-history` | ADM | PR_ONLY_EQUIVALENT | #31 GET /admin/audit-logs (audit, not login history) |
| 8.4.12 | POST | `/admin/admins` | ADM | MISSING | – |
| 8.4.12 | GET | `/health` | PUB | MISSING | – |

Routes on `main` that are not in the SRS list: `GET /health/database`, `GET /`, `GET /auth/admin-test` (**unguarded by MFA; removed only in PR #31**), `GET /admin/users`, `GET /auth/me`, `GET/PATCH /customer/profile`, `POST /customer/profile/contact-change`, `GET /admin/products`, `POST /admin/products/:id/decision`, `GET /admin/verifications/:id/documents/:docId/link`, `GET /seller/listings/:id`, listing-media routes, `/uploads/*` token routes, `POST/DELETE /inventory/reservations`, `POST /seller/inventory/reservations/:id/fulfill`, `GET /seller/inventory/:id/movements/export`, `PATCH /seller/inventory/:id/threshold`.

## 10. Frontend coverage

Pages present on `main`: `/`, `/search`, `/products/[id]`, `/compare`, `/shops/[slug]`, `/shops/nearby`, `/cart`, `/account`, `/account/profile`, `/account/addresses`, `/account/security`, `/forgot-password`, `/onboarding` (includes the admin verification queue), `/admin/catalogue`, `/seller/listings`, `/seller/inventory`, `/seller/shop-hours`, `/seller/delivery`.

Static or placeholder UI on `main`:
- The homepage `/` hard-codes sample shops (replaced by live data only in PR #37).
- `components/common/NotificationsPanel.tsx` calls `notificationsApi.list()` but no `/notifications` route exists and the component is imported nowhere.

Missing pages (SRS user journeys): checkout, order history/detail, wishlist/favorites, reviews, messaging, notifications, seller orders/returns/reports/expenses/subscription/dashboard, admin login/MFA, dashboard, users/customers, sellers, categories/brands UI, plans, payments, complaints, settings, audit logs, content. Items in PRs: checkout and orders (#35), admin login/dashboard/users/audit (#31), seller dashboard/sales (#38).

## 11. Corrections to earlier status statements

- FR-SEL-014: the earlier text said the 100-way concurrency acceptance evidence remained; `test/inventory.e2e-spec.ts` contains "serializes 100 concurrent reservations for 10 available units without overselling". Status is PARTIALLY_VERIFIED because checkout-linked reservation is not on `main`.
- Earlier VERIFIED labels downgraded to PARTIALLY_VERIFIED because an acceptance clause lacks a named automated test: FR-CUS-002, FR-CUS-004, FR-SEL-016, FR-SEL-012 (notification), FR-SEL-004, FR-ADM-007. Earlier VERIFIED retained where tests exist: FR-CUS-017, FR-SEL-001, FR-SEL-010, FR-SEL-011, FR-SEL-015, FR-SEL-017.
- The branch `feat/fr-adm-010-category-management` (`8e70e2e`) is unverified work in progress and does not change any status here.
