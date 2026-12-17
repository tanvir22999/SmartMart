# SmartMart implementation status

Source of requirements: *SmartMart Software Requirements Specification* version 1.1 (FR and NFR IDs below). The SRS PDF is not stored in this repository.

Last audit: 14 December 2026, starting from commit `2663747`.

**Status meanings**

- `COMPLETED_VERIFIED`: meets the acceptance criteria and tests covering them were run and passed.
- `IMPLEMENTED_NOT_VERIFIED`: code exists but is not fully tested against the acceptance criteria.
- `PARTIALLY_IMPLEMENTED`: some of the requirement exists; the gap is listed.
- `NOT_IMPLEMENTED`: nothing usable exists yet.
- `BLOCKED`: cannot progress without something external.

**External items needed later** (none blocks the current milestone): email and SMS delivery accounts (OTPs are only printed to the console today), Applink credentials and approval (FR-SMS-*), payment merchant approval (FR-CUS-038 and Phase 5), Gemini API key (Phase 4), object storage for production files.

## Totals

| Status | Requirements |
|---|---|
| COMPLETED_VERIFIED | 0 |
| IMPLEMENTED_NOT_VERIFIED | 3 |
| PARTIALLY_IMPLEMENTED | 26 |
| NOT_IMPLEMENTED | 181 |
| BLOCKED | 0 |

## Customer

| ID | Requirement | Priority | Phase | Status | Implementation files | Tests / verification | Remaining work |
|---|---|---|---|---|---|---|---|
| FR-CUS-001 | Customer registration | Must | 1 | PARTIALLY_IMPLEMENTED | `apps/api/src/auth/` | Controller instantiation only; no registration tests | No web page. OTPs are not delivered (console only). Duplicate account message reveals existence. No common-password check, no hourly OTP limit, no session after verification. |
| FR-CUS-002 | Sign in, sign out and sessions | Must | 1 | PARTIALLY_IMPLEMENTED | `apps/api/src/auth/` | `auth.service.spec.ts`, `login-attempt.service.spec.ts` (login lockout only) | No web page. Refresh token is returned in the body instead of an HttpOnly cookie; reuse does not revoke the session family; refresh lifetime defaults to 7 days (SRS 30); suspended users get the "please verify" message. |
| FR-CUS-003 | Password change, recovery and account security | Must | 1 | NOT_IMPLEMENTED | – | None | Password change, reset and session list. The `PASSWORD_RESET` enum value exists but is unused. |
| FR-CUS-004 | Customer profile and picture | Must | 1 | PARTIALLY_IMPLEMENTED | `apps/api/src/auth/auth.controller.ts` (`GET /auth/me`) | None | Read only: no profile update, picture or language change, no web page. |
| FR-CUS-005 | Delivery addresses | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Exactly one default exists when any address exists; historical orders keep the original address. |
| FR-CUS-006 | Order and purchase history | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Requesting another customer's order ID returns 404; 100 orders paginate 20 per page. |
| FR-CUS-007 | Account deletion and data export [Added] | Should | 5 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: A closed account cannot sign in; past orders remain consistent with anonymised identity. |
| FR-CUS-008 | Product search | Must | 1 | IMPLEMENTED_NOT_VERIFIED | `apps/api/src/catalogue/`, `prisma/migrations/20261216130000_add_catalogue/`; `apps/web/src/components/catalogue/SearchPage.tsx` | `test/catalogue.e2e-spec.ts` (14) and `src/catalogue/catalogue.spec.ts` (9) passed against local PostgreSQL; web tests `catalogue-flows.test.tsx` passed; not run in a browser | p95 on the reference data set (NFR-PERF-02) not measured; browser check pending. |
| FR-CUS-009 | Bangla and English search | Must | 1 | PARTIALLY_IMPLEMENTED | `apps/api/src/catalogue/`, `prisma/migrations/20261216130000_add_catalogue/` (`search-query.ts`, pg_trgm, `Synonym` seed) | `test/catalogue.e2e-spec.ts` (14) and `src/catalogue/catalogue.spec.ts` (9) passed against local PostgreSQL; web tests `catalogue-flows.test.tsx` passed; not run in a browser | Synonym list is a small seed; ranking not tuned on real data. |
| FR-CUS-010 | Filter and sort results | Must | 1 | PARTIALLY_IMPLEMENTED | `apps/api/src/catalogue/`, `prisma/migrations/20261216130000_add_catalogue/`; `SearchPage.tsx` | `test/catalogue.e2e-spec.ts` (14) and `src/catalogue/catalogue.spec.ts` (9) passed against local PostgreSQL; web tests `catalogue-flows.test.tsx` passed; not run in a browser | Brand, rating and delivery filters are not in the UI; rating and delivery data do not exist yet. |
| FR-CUS-011 | AI shopping assistant entry | Should | 4 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Every price, stock status and rating shown comes from a tool result, not from generated text. |
| FR-CUS-012 | Product details page | Must | 1 | PARTIALLY_IMPLEMENTED | `GET /products/:id`, `/products/:id/offers`; `ProductPage.tsx` | `test/catalogue.e2e-spec.ts` (14) and `src/catalogue/catalogue.spec.ts` (9) passed against local PostgreSQL; web tests `catalogue-flows.test.tsx` passed; not run in a browser | Images, reviews, questions, shop link and delivery information. |
| FR-CUS-013 | Compare the same product across shops | Must | 1 | IMPLEMENTED_NOT_VERIFIED | `POST /compare`; `ComparePage.tsx` | `test/catalogue.e2e-spec.ts` (14) and `src/catalogue/catalogue.spec.ts` (9) passed against local PostgreSQL; web tests `catalogue-flows.test.tsx` passed; not run in a browser | Browser check pending. |
| FR-CUS-014 | Best-option highlights and total cost | Must | 1 | PARTIALLY_IMPLEMENTED | `highlights.ts`; `ProductPage.tsx`; `ComparePage.tsx` | `test/catalogue.e2e-spec.ts` (14) and `src/catalogue/catalogue.spec.ts` (9) passed against local PostgreSQL; web tests `catalogue-flows.test.tsx` passed; not run in a browser | Delivery charge is null until Phase 3; best-rated label needs reviews. |
| FR-CUS-015 | Choose current or manual location | Must | 1 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Changing location updates distances; the site works fully without granting permission. |
| FR-CUS-016 | Nearby shops on list and map | Must | 1 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Distances are within 1% of reference calculations; no shop outside the radius appears. |
| FR-CUS-017 | Public shop page, hours and directions | Must | 1 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Open/closed status is correct at boundary times, including hours that pass midnight. |
| FR-CUS-018 | Find the nearest affordable shop with a product | Must | 1 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Results contain only in-stock listings within limits; ranking is reproducible from the stated formula. |
| FR-CUS-019 | Favorite products and shops | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Displayed prices equal current listing prices. |
| FR-CUS-020 | Multiple favorite lists | Should | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: A product can be in several lists but once in each. |
| FR-CUS-021 | Favorite alerts and offers | Should | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: A price drop creates one in-app notification within 15 minutes; none after opt-out. |
| FR-CUS-022 | Quality and verification information | Must | 1 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Badges appear only for records with the matching approved status. |
| FR-CUS-023 | Submit verified-purchase review | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: A non-purchaser receives 403; rating averages update correctly. |
| FR-CUS-024 | Read reviews and ratings | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Average and count match visible reviews. |
| FR-CUS-025 | Report product, seller or review | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: The report appears in the admin queue within 1 minute and its status is visible to the reporter. |
| FR-CUS-026 | Availability status | Must | 2 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Status changes within 5 seconds of a stock change. |
| FR-CUS-027 | Request a pre-order | Should | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Quantity below minimum is rejected; the customer sees the expected date before committing. |
| FR-CUS-028 | Notify me when available | Should | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Restocking sends exactly one notification per subscriber. |
| FR-CUS-029 | Real-time messaging | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Delivery p95 under 2 seconds when online; reload shows the same history in order. |
| FR-CUS-030 | Images in chat | Should | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: A non-participant cannot open the image URL after expiry. |
| FR-CUS-031 | Presence, unread and message alerts | Should | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Unread count equals unread messages across devices. |
| FR-CUS-032 | Block and report in chat | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: A blocked sender cannot deliver messages. |
| FR-CUS-033 | Shopping cart | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Totals equal the sum of server-calculated lines and charges. |
| FR-CUS-034 | Multi-shop checkout and place order | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: A cart from 3 shops creates 1 checkout and 3 seller orders; 50 concurrent buyers of 1 unit produce exactly 1 success. |
| FR-CUS-035 | Order tracking | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: An illegal transition returns 409; every change is timestamped with the actor. |
| FR-CUS-036 | Cancel an order [Added] | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Stock is released exactly once even if pressed twice. |
| FR-CUS-037 | Cash on Delivery | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Reports separate collected and pending COD. |
| FR-CUS-038 | Online payment | Must | 5 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: A forged callback changes nothing; a duplicated callback is processed once. |
| FR-CUS-039 | Receipts and transaction history | Must | 5 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Receipt totals equal stored transaction amounts. |
| FR-CUS-040 | Return request | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Requests outside the window are refused with the reason; every step is logged. |
| FR-CUS-041 | Refund tracking | Must | 5 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Status matches the gateway query result after reconciliation. |
| FR-CUS-042 | Notifications and preferences | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Each defined event creates the notification; delivery status is queryable. |

## Seller

| ID | Requirement | Priority | Phase | Status | Implementation files | Tests / verification | Remaining work |
|---|---|---|---|---|---|---|---|
| FR-SEL-001 | Business registration | Must | 1 | PARTIALLY_IMPLEMENTED | `apps/api/src/seller/`, migration `20261214130000_add_seller_business` | `test/seller-business.e2e-spec.ts` passed against PostgreSQL | Web page. Guest sign-up path goes through registration first. Map pin picker. Duplicate-name flag has no admin view yet. |
| FR-SEL-002 | Business verification submission | Must | 1 | PARTIALLY_IMPLEMENTED | `apps/api/src/seller/verification.*`, `apps/api/src/uploads/`, `apps/api/src/storage/` | `test/business-verification.e2e-spec.ts` passed against PostgreSQL; `file-type.spec.ts` | Web page; seller notification; document renewal on expiry; production object storage (local disk only, not encrypted by the app). |
| FR-SEL-003 | Business profile and media | Must | 1 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Changes appear publicly within 1 minute. |
| FR-SEL-004 | Location, hours, closure and delivery availability | Must | 1 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Customer status and nearby results reflect changes immediately. |
| FR-SEL-005 | Create and manage shop branches | Should | 6 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Each branch holds its own stock and appears separately in nearby results. |
| FR-SEL-006 | Create a product listing | Must | 1 | PARTIALLY_IMPLEMENTED | `apps/api/src/seller/listings.*`; `ListingsManager.tsx` | `test/catalogue.e2e-spec.ts` (14) and `src/catalogue/catalogue.spec.ts` (9) passed against local PostgreSQL; web tests `catalogue-flows.test.tsx` passed; not run in a browser | Images, delivery info, plan limits, barcode scan. |
| FR-SEL-007 | Edit, activate, deactivate and delete listings | Must | 1 | IMPLEMENTED_NOT_VERIFIED | `apps/api/src/seller/listings.*`; `ListingsManager.tsx` | `test/catalogue.e2e-spec.ts` (14) and `src/catalogue/catalogue.spec.ts` (9) passed against local PostgreSQL; web tests `catalogue-flows.test.tsx` passed; not run in a browser | Edit screen changes price only; browser check pending. |
| FR-SEL-008 | Product images and videos | Must | 1 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Thumbnails are generated; non-image content with an image extension is rejected. |
| FR-SEL-009 | Assign categories and brand | Must | 1 | PARTIALLY_IMPLEMENTED | `listings.service.ts` (required attributes), `admin-catalogue.*` | `test/catalogue.e2e-spec.ts` (14) and `src/catalogue/catalogue.spec.ts` (9) passed against local PostgreSQL; web tests `catalogue-flows.test.tsx` passed; not run in a browser | Attribute entry fields in the seller form. |
| FR-SEL-010 | Add stock and adjust quantity | Must | 2 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: On-hand equals the sum of all movements. |
| FR-SEL-011 | Remove damaged or expired stock | Must | 2 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: The movement stores reason, user, time and quantity. |
| FR-SEL-012 | Stock views and low-stock alerts | Must | 2 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Crossing the threshold creates one notification. |
| FR-SEL-013 | Stock movement history | Must | 2 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Every change from any source, including AI, has one entry. |
| FR-SEL-014 | Automatic reservation and overselling prevention | Must | 2 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Concurrency test of 100 parallel requests for 10 units yields exactly 10 successes; replaying a request changes nothing. |
| FR-SEL-015 | Record offline sale manually | Must | 2 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: The example gives stock 18 immediately on the public page. |
| FR-SEL-016 | Sales records and history | Must | 2 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Filtered totals equal the sum of rows. |
| FR-SEL-017 | Void or correct an offline sale [Added] | Must | 2 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Stock returns exactly once. |
| FR-SEL-018 | Unified online and offline synchronisation | Must | 2 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: After mixed concurrent online and offline operations, on-hand equals opening stock plus all movements. |
| FR-SEL-019 | POS integration API | Could | 7 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Re-sending a batch changes nothing. |
| FR-SEL-020 | Import products and stock from a file | Should | 2 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Preview changes nothing; applied results match the preview. |
| FR-SEL-021 | Regular and discounted prices | Must | 2 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Effective price is correct before, during and after the window. |
| FR-SEL-022 | Promotional offers | Should | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Each offer type passes a price calculation test at its boundaries. |
| FR-SEL-023 | Configure pre-order and made-to-order | Should | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Terms are snapshotted on each pre-order. |
| FR-SEL-024 | Process pre-orders | Should | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Each status change notifies the customer. |
| FR-SEL-025 | View, accept or reject new orders | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Accept and reject are possible once only. |
| FR-SEL-026 | Prepare orders, update status and cancel | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Overdue orders are flagged to seller and admin. |
| FR-SEL-027 | Manage returns and refunds | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Refund cannot exceed item amount plus returnable charges. |
| FR-SEL-028 | Delivery settings | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Free-delivery threshold and area rules calculate correctly. |
| FR-SEL-029 | Add delivery and courier information | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Tracking data is visible on the customer timeline. |
| FR-SEL-030 | Customer communication and customer list | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: A seller cannot list customers of another shop. |
| FR-SEL-031 | Business dashboard | Must | 2 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Cards equal the matching report totals. |
| FR-SEL-032 | Sales and financial reports | Must | 2 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Report totals reconcile with transaction rows for a seeded data set. |
| FR-SEL-033 | Expenses and estimated profit | Must | 2 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Seeded data gives exactly the expected four figures. |
| FR-SEL-034 | Download reports | Should | 2 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Exported totals equal screen totals. |
| FR-SEL-035 | Respond to reviews and report abuse | Should | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: No seller endpoint can remove a review. |
| FR-SEL-036 | Subscription: view, upgrade and renew | Must | 5 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Limits change immediately after validated payment. |
| FR-SEL-037 | Shop customisation | Could | 6 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Settings apply only while the entitlement is active. |

## Administrator

| ID | Requirement | Priority | Phase | Status | Implementation files | Tests / verification | Remaining work |
|---|---|---|---|---|---|---|---|
| FR-ADM-001 | Secure admin sign-in | Must | 1 | PARTIALLY_IMPLEMENTED | `apps/api/src/auth/roles.guard.ts`, `apps/api/src/admin/` | No authorisation tests | No TOTP MFA, no separate admin session or idle timeout, no way to create the first admin. |
| FR-ADM-002 | Admin dashboard counts | Must | 1 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Counts match database queries on seeded data. |
| FR-ADM-003 | Dashboard charts | Should | 6 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Chart values equal the summary data. |
| FR-ADM-004 | View and search customers | Must | 1 | PARTIALLY_IMPLEMENTED | `apps/api/src/admin/` (`GET /admin/users`) | None | No search, pagination, profile view, order history or access logging. |
| FR-ADM-005 | Restrict customer accounts and handle reports | Must | 1 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Suspension revokes sessions immediately. |
| FR-ADM-006 | View and manage sellers | Must | 1 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: All listed sections load for a seeded seller. |
| FR-ADM-007 | Verify businesses | Must | 1 | PARTIALLY_IMPLEMENTED | `apps/api/src/admin/admin-verifications.*` | `test/business-verification.e2e-spec.ts` passed against PostgreSQL | Web review screen; seller notification; admin MFA (FR-ADM-001). |
| FR-ADM-008 | Suspend or reactivate sellers | Must | 1 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: A suspended shop disappears from search within 1 minute. |
| FR-ADM-009 | Top-performing sellers | Could | 6 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Rankings reproduce from seeded data. |
| FR-ADM-010 | Manage categories and subcategories | Must | 1 | PARTIALLY_IMPLEMENTED | `apps/api/src/categories/`, `admin-catalogue.*` | `test/catalogue.e2e-spec.ts` (14) and `src/catalogue/catalogue.spec.ts` (9) passed against local PostgreSQL; web tests `catalogue-flows.test.tsx` passed; not run in a browser | Admin screen. |
| FR-ADM-011 | Manage brands and attributes | Must | 1 | PARTIALLY_IMPLEMENTED | `admin-catalogue.*` | `test/catalogue.e2e-spec.ts` (14) and `src/catalogue/catalogue.spec.ts` (9) passed against local PostgreSQL; web tests `catalogue-flows.test.tsx` passed; not run in a browser | Admin screen; brand edit and deactivate. |
| FR-ADM-012 | Product moderation and platform rules | Must | 3 | PARTIALLY_IMPLEMENTED | `GET /admin/products`, `POST /admin/products/:id/decision` | `test/catalogue.e2e-spec.ts` (14) and `src/catalogue/catalogue.spec.ts` (9) passed against local PostgreSQL; web tests `catalogue-flows.test.tsx` passed; not run in a browser | Admin screen; reports, suspension and takedown of listings. |
| FR-ADM-013 | Manage subscription plans | Must | 5 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: No price or limit is hard-coded. |
| FR-ADM-014 | Enforce listing and plan limits | Must | 2 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Parallel publish requests cannot exceed the limit. |
| FR-ADM-015 | Subscription history and special offers | Should | 5 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Every state change appears in history. |
| FR-ADM-016 | Payment oversight | Must | 5 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Each transaction has a traceable event chain. |
| FR-ADM-017 | Financial reports | Must | 5 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Totals reconcile to the ledger to the paisa. |
| FR-ADM-018 | Configure commissions | Must | 5 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Each order item resolves to exactly one rule. |
| FR-ADM-019 | Calculate commissions automatically | Must | 5 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Sample cases for every rule type and partial refund match. |
| FR-ADM-020 | Seller payouts and settlement records | Must | 5 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Statement balance equals the ledger sum and cannot be paid twice. |
| FR-ADM-021 | Website content management | Should | 6 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Published changes appear within 1 minute; old versions are retrievable. |
| FR-ADM-022 | Platform settings, maintenance and announcements | Should | 6 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Maintenance mode returns 503 to users and still processes gateway callbacks. |
| FR-ADM-023 | Complaints handling | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: The queue shows age and highlights cases over 72 hours. |
| FR-ADM-024 | Moderation and fraud investigation | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Each action has actor, reason, time and target. |
| FR-ADM-025 | Audit logs and login history | Must | 1 | PARTIALLY_IMPLEMENTED | `AuditLog` model, append-only trigger; verification decisions and document views | `test/business-verification.e2e-spec.ts` passed against PostgreSQL | Other actions, login history, search screen. |
| FR-ADM-026 | Admin groups and permissions | Should | 6 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: A Moderator cannot call finance endpoints. |

## AI

| ID | Requirement | Priority | Phase | Status | Implementation files | Tests / verification | Remaining work |
|---|---|---|---|---|---|---|---|
| FR-AI-001 | Natural-language product search | Must | 4 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: At least 85% correct filter extraction on a 100-query bilingual test set (validate). |
| FR-AI-002 | Voice search | Should | 4 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Transcript is always visible and editable before or with results. |
| FR-AI-003 | Image-assisted product search | Could | 4 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Results are real catalogue items labelled "possible matches". |
| FR-AI-004 | Recommendations by requirement and budget | Should | 4 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Every recommended item exists, is within the stated budget or is flagged as above it. |
| FR-AI-005 | Compare and explain specifications | Should | 4 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Each stated value matches the record. |
| FR-AI-006 | Review summaries | Could | 4 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Summary mentions the review count and links to the reviews. |
| FR-AI-007 | Order-related questions | Should | 4 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Asking about another user's order reveals nothing. |
| FR-AI-008 | AI product creation from image | Should | 4 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: The result is always a draft; unapproved text is not public. |
| FR-AI-009 | Extract information from labels | Could | 4 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Extracted fields are visibly marked until confirmed. |
| FR-AI-010 | Voice-based sales entry | Must | 4 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Without confirmation no row changes; double tap records one sale. |
| FR-AI-011 | AI inventory update by text or voice | Must | 4 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: The movement is marked source AI with the original transcript reference. |
| FR-AI-012 | Stock updates from documents | Could | 4 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Only ticked lines are applied. |
| FR-AI-013 | Business insights and low-stock prediction | Should | 6 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Figures in the summary equal report figures. |
| FR-AI-014 | Generate business reports from a request | Could | 6 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Output equals the same report run manually. |
| FR-AI-015 | Platform summaries and business trends | Could | 6 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Narrative numbers equal computed metrics. |
| FR-AI-016 | Suspicious activity, fake product and review assistance | Should | 6 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Every flag shows its reason and requires a human decision. |
| FR-AI-017 | Complaint categorisation | Could | 6 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Admin can always override. |
| FR-AI-018 | AI product matching assistance | Should | 4 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Conflicting storage, size or condition blocks a suggested merge. |
| FR-AI-019 | AI safety, usage limits and logging [Added] | Must | 4 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: An over-quota request is refused without calling the provider. |

## Additional

| ID | Requirement | Priority | Phase | Status | Implementation files | Tests / verification | Remaining work |
|---|---|---|---|---|---|---|---|
| FR-ADD-001 | Smart product matching | Must | 1 | PARTIALLY_IMPLEMENTED | `GET /seller/catalog/match`, `newProduct` proposals | `test/catalogue.e2e-spec.ts` (14) and `src/catalogue/catalogue.spec.ts` (9) passed against local PostgreSQL; web tests `catalogue-flows.test.tsx` passed; not run in a browser | Duplicate scoring beyond name similarity and barcode; admin merge. |
| FR-ADD-002 | Product price history and trends | Should | 6 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: The chart matches recorded changes. |
| FR-ADD-003 | Target price alerts | Should | 6 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Crossing the target sends one notification. |
| FR-ADD-004 | Expiry management | Should | 2 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: An expired batch cannot be reserved or sold. |
| FR-ADD-005 | Multi-branch operations | Should | 6 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Selling at one branch does not change another's stock. |
| FR-ADD-006 | Promotions and advertising | Could | 6 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: No paid item appears without the label. |
| FR-ADD-007 | Loyalty points and membership | Could | 6 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Points ledger balances after earn, redeem, refund and expiry. |
| FR-ADD-008 | Coupons and promotional codes | Could | 6 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Usage limit holds under concurrent use. |
| FR-ADD-009 | Referral rewards | Could | 6 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: No reward before a completed order. |
| FR-ADD-010 | Return dispute escalation and resolution | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Full timeline is visible to both parties. |
| FR-ADD-011 | Courier API integration | Won't (v1) | 7 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Not part of current acceptance. |
| FR-ADD-012 | Languages beyond Bangla and English | Won't (v1) | 7 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: No hard-coded interface text. |

## Applink SMS

| ID | Requirement | Priority | Phase | Status | Implementation files | Tests / verification | Remaining work |
|---|---|---|---|---|---|---|---|
| FR-SMS-001 | SMS provider adapter and Applink send | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: A contract test shows the required request fields. Replacing the provider with the mock needs a configuration change only. No credential appears in any response, log or client bundle. |
| FR-SMS-002 | SMS alert consent and recipient address | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: No SMS is sent to a user without active consent. After opt-out, queued messages are suppressed. |
| FR-SMS-003 | Order confirmation SMS | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Placing an order succeeds while Applink is unreachable. Repeating the order event creates no second SMS. |
| FR-SMS-004 | Order status update SMS | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: A status outside the list sends no SMS. A retried status request sends no duplicate. |
| FR-SMS-005 | New seller order SMS | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: A multi-shop checkout sends each consenting seller exactly one message about its own order. |
| FR-SMS-006 | Other approved account notifications | Should | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: An unlisted event type cannot be enabled through the API. |
| FR-SMS-007 | SMS request and delivery records | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: For any test message an administrator can see every attempt, its code and its times. |
| FR-SMS-008 | Applink delivery report processing | Should | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Sending the same report twice changes the record once. A report without the correct key is rejected. |
| FR-SMS-009 | Status code handling and controlled retry | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Tests with a mock cover each code class. An authentication failure produces one alert and no retry storm. |
| FR-SMS-010 | SMS usage limits and cost control | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Parallel sends never exceed a limit. An over-length template is refused. |
| FR-SMS-011 | Admin SMS notification settings and templates | Must | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: Every change appears in the audit log. In TEST mode a number outside the list receives nothing. |
| FR-SMS-012 | SMS log, health and test message | Should | 3 | NOT_IMPLEMENTED | – | None | Entire requirement. Acceptance: The page never shows the password or the full phone number. |

## Non-functional requirements

| ID | Requirement | Status | Evidence | Remaining work |
|---|---|---|---|---|
| NFR-PERF-01 | Read APIs (details, lists): p95 ≤ 500 ms, p99 ≤ 1.2 s at the server, at 100 requests/second **(validate)** | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-PERF-02 | Product search and nearby search: p95 ≤ 1.0 s on the reference data set **(validate)** | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-PERF-03 | Write APIs (checkout, sale, stock): p95 ≤ 1.5 s excluding gateway time **(validate)** | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-PERF-04 | Public pages: Largest Contentful Paint ≤ 2.5 s, Interaction to Next Paint ≤ 200 ms, layout shift ≤ 0.1 on a mid-range Android phone over 4G | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-PERF-05 | Lists are paginated, default 20 and maximum 100 items; no unbounded query | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-PERF-06 | AI text answer: first visible response p95 ≤ 4 s, hard timeout 20 s then fallback **(validate)** | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-PERF-07 | Live message and stock update delivery: p95 ≤ 2 s for connected clients **(validate)** | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-PERF-08 | Initial JavaScript for a public page ≤ 250 KB compressed **(proposed)** | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-SCAL-01 | Support 200 concurrent active users on one 2 vCPU / 4 GB application server with p95 targets met **(validate)** | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-SCAL-02 | Growth path to 2,000 concurrent users by adding stateless application instances, Redis and a larger database, without redesign **(validate)** | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-SCAL-03 | Application servers keep no session or file state on local disk | PARTIALLY_IMPLEMENTED | `StorageProvider` interface; None for production storage | Object storage provider; only local disk exists. |
| NFR-SCAL-04 | Catalogue of 1,000,000 listings reachable with indexing; a separate search engine is added only if NFR-PERF-02 fails | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-SCAL-05 | REST API is versioned and client-independent so mobile apps can use it | PARTIALLY_IMPLEMENTED | `configure-app.ts`; e2e uses `/api/v1` | Unprefixed aliases remain for compatibility; SRS response envelope and error codes not used yet. |
| NFR-AVL-01 | Production availability ≥ 99.5% per month (about 3.6 h downtime), excluding announced maintenance. Free demo hosting has no target | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-REL-01 | No confirmed order, payment or stock movement is lost after a success response | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-REL-02 | Payment reconciliation runs every 5 minutes and resolves or flags pending payments older than 15 minutes | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-REL-03 | Incomplete checkouts are expired and their stock released within 2 minutes of the deadline | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-REL-04 | Failure of AI, maps, SMS or email does not stop browsing, ordering with COD or recording sales | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-REL-05 | Background jobs retry with exponential backoff and move to a failed queue after 5 attempts | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-REL-06 | Each notification records queued, sent, failed or read state | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-BCK-01 | Automated daily database backup, encrypted, kept 30 days, copied outside the database provider | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-BCK-02 | Recovery point objective ≤ 24 h at launch and ≤ 1 h once orders are paid online (point-in-time recovery) | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-BCK-03 | Recovery time objective ≤ 4 h; restore tested every quarter | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-DB-01 | Zero overselling: 0 ≤ reserved ≤ on_hand enforced by database constraints | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-DB-02 | Checkout, payment confirmation, stock change and ledger posting each run in one database transaction | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-DB-03 | Money is stored as NUMERIC(12,2), never floating point | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-DB-04 | A nightly job checks stock against movement totals and ledger balances and alerts on any difference | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-DB-05 | Schema changes only through versioned migrations | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-SEC-01 | All traffic over HTTPS (TLS 1.2+) with HSTS | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-SEC-02 | Passwords hashed with Argon2id; no secret in source code or logs | PARTIALLY_IMPLEMENTED | Argon2id in `auth.service.ts`; `.env` ignored by git; Unit tests use Argon2id hashes | No automated secret scan. |
| NFR-SEC-03 | Every non-public endpoint enforces authentication, role and ownership | PARTIALLY_IMPLEMENTED | `AuthGuard`, `RolesGuard`, seller queries scoped to the signed-in user; e2e: 401, 403 and own-data checks on seller business | Matrix for all endpoints as they are added. |
| NFR-SEC-04 | Rate limits as in Section 12.10 | PARTIALLY_IMPLEMENTED | Login lockout (`LoginAttempt`); Unit tests | No rate limit on register, OTP resend or refresh. |
| NFR-SEC-05 | No unresolved high or critical finding from dependency audit and OWASP ZAP baseline before release | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-PRV-01 | Collect only needed data; record consent with version and time | PARTIALLY_IMPLEMENTED | `ConsentRecord`; None | Data inventory; consent IP not stored. |
| NFR-PRV-02 | Personal data export or closure request completed within 30 days **(proposed)** | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-PRV-03 | No phone, email, address, NID or payment data is sent to an AI provider | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-USE-01 | 8 of 10 first-time shop owners add a product and record a sale without help | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-USE-02 | Common seller tasks (record sale, add stock) take ≤ 4 taps after opening the dashboard, excluding typing | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-USE-03 | Every error message says what happened and what to do next, in the chosen language | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-ACC-01 | WCAG 2.2 level AA for customer and seller core journeys | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-ACC-02 | Touch targets ≥ 44 × 44 px; contrast ≥ 4.5:1 for body text; usable at 200% zoom | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-ACC-03 | Voice features always have a typed alternative | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-LOC-01 | 100% of interface strings come from Bangla and English translation files; language switch without losing the page | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-LOC-02 | Bangla renders correctly (conjuncts, ৳, Bangla digits where chosen); times shown in Asia/Dhaka; stored in UTC | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-COMP-01 | Works on current and previous two versions of major browsers; layouts from 360 px to 1920 px | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-COMP-02 | Voice and location features degrade gracefully where unsupported | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-IMG-01 | Upload limit 5 MB per image; server creates WebP sizes of about 320, 800 and 1600 px; thumbnails typically ≤ 60 KB | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-IMG-02 | Images served from object storage through a CDN; private documents only by signed URLs valid ≤ 10 minutes | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-MNT-01 | TypeScript strict mode; lint and type check pass before merge | PARTIALLY_IMPLEMENTED | `apps/api/tsconfig.json` (strict); Type check and lint pass (one existing unused-import warning) | No CI. |
| NFR-MNT-02 | Modules communicate through public service interfaces only; no cross-module table writes | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-MNT-03 | Unit test line coverage ≥ 80% for inventory, order, payment and commission logic; ≥ 60% overall **(proposed)** | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-MNT-04 | A new developer can run the system locally in ≤ 30 minutes from the README | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-ERR-01 | All API errors use one format with code, message and request ID; no stack traces to clients | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-LOG-01 | Structured JSON logs with request ID; passwords, tokens and OTPs redacted | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-LOG-02 | Application logs kept 30 days; audit logs per FR-ADM-025 | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-MON-01 | Alerts within 5 minutes for service down, error rate > 2% for 5 minutes, failed backups, payment mismatches and 80% of AI budget | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-SMS-01 | The Applink password exists only in the server's secret store and process memory; never in the database, logs, client code or repository | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-SMS-02 | SMS is sent only by the background worker after commit; an SMS outage changes no order result and delays no in-app or email notice | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-SMS-03 | At most one accepted Applink send for each event, recipient and order state, except a confirmed manual retry | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-SMS-04 | Every attempt is logged with request ID and code, with the number masked and without the password | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-SMS-05 | With Applink healthy, 95% of queued SMS are submitted within 60 seconds **(validate)** | NOT_IMPLEMENTED | – | Not yet addressed |
| NFR-SMS-06 | Adding an SMS provider needs a new adapter and configuration only, with no change to order, seller or account modules | NOT_IMPLEMENTED | – | Not yet addressed |
