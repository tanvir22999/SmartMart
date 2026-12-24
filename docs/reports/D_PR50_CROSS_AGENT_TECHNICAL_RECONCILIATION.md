# SmartMart — PR #50 Cross-Agent Technical Reconciliation

**Review date:** 21 December 2026 (Asia/Dhaka)  
**Repository:** `tanvir22999/SmartMart`  
**Review mode:** Read-only cross-agent reconciliation  
**Baseline:** `6b2a89336dd7c3a8b0057329bb446dab5df03cc2`  
**PR:** #50 — `docs/adminmfa-sel008-sel009-reviews`  
**Disposition:** FR-SEL-008 **PARTIAL**; FR-SEL-009 **PARTIAL**; Admin MFA runtime identity **UNVERIFIED — OPERATOR EVIDENCE REQUIRED**.

## 1. Executive summary

This update reconciles existing Agent 1, Agent 3 and Agent 4 coordination findings with the SRS v1.0, Agent 2 Reports B/C, the merged listing-media PRs #28/#29, the unmerged Admin catalogue PR #40, and the current baseline source descriptions. It does not treat open PR claims as merged implementation and does not represent the short coordination summaries as the missing full agent audits.

Key outcomes:

1. **FR-SEL-008:** merged media upload/gallery foundation is present from PR #28, and PR #29 added legacy UI response normalization. The SRS-required generated thumbnail/size variants remain absent. Keep **PARTIAL**.
2. **FR-SEL-009:** baseline supports choosing an existing brand and category-defined attributes; seller-submitted missing-brand suggestion, attribution, pending resolution and approval/rejection lifecycle are not evidenced in the baseline. PR #40 adds Admin brand merge and category/attribute administration on an open Draft branch, but explicitly defers the seller suggestion queue. Keep **PARTIAL**.
3. **Admin MFA:** no diagnostic was executed through the running production NestJS process and its injected PrismaService. Exact status remains **UNVERIFIED — OPERATOR EVIDENCE REQUIRED**. No identity is inferred from CI, SQL Editor, PostgREST, Vercel Next.js or another connection.
4. Agent 1/3/4 evidence is available only as the limited coordination reports in PR #41 and PR descriptions/metadata. The exact Agent 1 final customer API/gap matrix, Agent 3 J-01–J-14 report and Agent 4 full Seller/Admin UI Acceptance Audit remain unrecovered. This limits the strength of cross-agent conclusions and is recorded below.

No code, schema, migration, database, RLS, grant, role, ownership, runtime configuration, PR merge or deployment was changed/performed. No tests were rerun.

## 2. Evidence register and authority

### 2.1 Canonical requirements

- SRS: `docs/SmartMart_Software_Requirements_Specification_SRS.pdf`, v1.0 dated 12 December 2026, draft-for-review requirements baseline.
- SRS page 31 (printed page 30): FR-SEL-008 and FR-SEL-009.
- SRS traceability: page 136/137 links seller media/classification to test cases TC-SEL-008 and TC-SEL-009.
- SRS security references include NFR-SEC-04 and NFR-PRV-01; storage durability/backup relevance includes NFR-BCK-01.
- SRS requirements are not implementation proof and do not replace the unrecovered approved Physical Schema Specification V2 or Payment & Reservation Technical Contract v1.

### 2.2 Agent reports and cross-agent evidence

| Evidence | Source / revision | What it supports | Limitation |
|---|---|---|---|
| Agent 1 customer frontend status | PR #41 branch `docs/central-agent-coordination`, blob `a49b885dbcba0ccb0a06dfb134839deefc608496` | Ownership boundary, customer frontend/checkout dependencies, no fresh full UI/API acceptance run | Not a FR-SEL-008 seller UI audit; exact Agent 1 final API/gap matrix missing |
| Agent 3 backend lifecycle status | PR #41 branch, blob `fb5b2254e5c5dc9641bd73df32926bd81413186c` | Backend ownership, baseline source areas, lifecycle/test evidence limitations | Exact J-01–J-14 report missing; no fresh tests |
| Agent 4 Seller/Admin UI status | PR #41 branch, blob `45968e327e269887440439eea80ab122da035f88` | Seller/Admin UI ownership, PR #40 limitations, deferred seller suggestion queue | Exact UI Acceptance Audit and full test mapping missing |
| Cross-report alignment | PR #41 branch, blob `35ad81bc7275405db247a5eac9c147f3221c5685` | Authority hierarchy, D1–D18/R-01–R-05, missing-source register | PR #41 itself remains open Draft, not merged |
| Agent 2 Report B | PR #50 original report | ListingMedia/StoredFile schema, upload, authorization, public visibility, cleanup, thumbnail and RLS gaps | Read-only source review; no live DB or new tests |
| Agent 2 Report C | PR #50 original report | Brand/Product schema, seller API behavior, admin lifecycle gap, policy questions | Read-only source review; no live DB or new tests |
| PR #28 | merged; merge commit `db2c59214b0d83bfcecb9e0f6c4fd314609e6dee` | Listing media foundation and reported CI run 50290165121 | PR body states thumbnail variants not generated and video-file upload omitted |
| PR #29 | merged; merge commit `152a2ad131d4c2171fe1085f12f53e108006fc19` | Legacy listing media response normalization and reported CI run 50293977169 | UI compatibility hardening, not thumbnail implementation |
| PR #40 | open Draft; head `531c237d53197e3c37ea024de947f85a38175fdb` | Proposed Admin category/brand/attribute UI/API; PR body reports CI 50521207012 | Not merged; seller brand/attribute suggestion queue explicitly deferred |

The PR #41 Agent reports were fetched read-only. PR #50 had no Agent 1/3/4 technical review comment at the time of this snapshot; the only observed comment was an automated Vercel deployment notification with a canceled deployment. Do not interpret that bot comment as an agent review or technical finding.

## 3. FR-SEL-008 — Listing Media reconciliation

### 3.1 SRS requirement

SRS v1.0, §2.2, page 31 (printed page 30), FR-SEL-008 is Must Have / Phase 1. It requires:
- multiple images and optional video link or short clip with alternative text;
- request upload URL, upload, server validation and size generation;
- reorder and set cover;
- reject invalid type or oversized content;
- up to eight images at 5 MB each; video up to 30 MB is marked proposed;
- generated thumbnails;
- reject non-image content even when the filename has an image extension.

Video upload is explicitly Could Have in the SRS alternative workflow; a video link is accepted first. Therefore missing video-file upload must not be conflated with the Must Have thumbnail gap.

### 3.2 Merged implementation evidence

PR #28 is merged. Its PR body describes:
- `ListingMedia` model and migration;
- up to eight JPEG/PNG/WebP images, 5 MB each;
- private upload pipeline with server-side ownership/status/MIME/size/expiry checks;
- required alt text, ordering, one cover, alt-text editing and removal;
- HTTPS YouTube/Vimeo links;
- public visibility gated on active listing/shop/seller/product/category;
- gallery presentation on product-offer and public-shop pages;
- regression tests for ownership, image limit, cover/order, video host, visibility and cleanup.

Agent 2 Report B independently records the reviewed implementation paths:
- `prisma/schema.prisma`
- `prisma/migrations/20261218180000_add_listing_media/migration.sql`
- `apps/api/src/seller/listings.service.ts`
- `apps/api/src/seller/listings.controller.ts`
- `apps/api/src/seller/dto/listing-media.dto.ts`
- `apps/api/src/seller/dto/update-listing-media.dto.ts`
- `apps/api/src/uploads/uploads.service.ts`
- `apps/api/src/uploads/uploads.controller.ts`
- `apps/api/src/uploads/dto/create-upload.dto.ts`
- `apps/api/src/uploads/file-type.ts`
- `apps/api/src/uploads/strip-image-metadata.ts`
- `apps/api/src/storage/storage.provider.ts`
- `apps/api/src/seller/listings-media.spec.ts`
- `apps/api/src/catalogue/public-catalogue.service.ts`

Report B records `StoredFile` ownership, object key uniqueness, MIME/size/status/expiry and the one-to-one media relation. `ListingMedia` has listing/file linkage, type, alt text, video URL, order and cover fields; FK/check/partial unique constraints protect media shape, one cover and one video link. The service validates image bytes/MIME, strips metadata, restricts attachment to an owned uploaded unexpired file, caps at eight, serializes listing mutation and records audit events. Public media is conditional on listing/shop/seller/product/category publication state.

### 3.3 Agent 1 and Agent 4 frontend reconciliation

- Agent 1's PR #41 status is a customer frontend coordination report, not a seller media acceptance report. It does not supply a new seller-media UI acceptance matrix.
- PR #28's merged description does establish that product-offer and public-shop pages display the media gallery, and seller media management endpoints/UI paths were included in the merged change. This is PR evidence, not a fresh independent Agent 1 acceptance run.
- PR #29 is merged and adds a frontend compatibility boundary for legacy/malformed media arrays; its description reports normalizer and seller UI regression coverage. It does not create or generate thumbnail variants.
- Agent 4 owns Seller/Admin UI. Its PR #41 status report does not document a dedicated FR-SEL-008 audit or test matrix. The exact Agent 4 UI Acceptance Audit is still missing. Consequently, UI acceptance beyond the merged PR descriptions and named tests is not independently verified.

### 3.4 Remaining gaps and compatibility

| Area | Reconciled result | Owner / dependency |
|---|---|---|
| Upload ownership and cross-seller isolation | Implemented in reviewed API and covered by named tests in PR #28/Report B | Agent 3 API; Agent 2 DB uniqueness/FKs |
| Image type validation | Byte/MIME validation and metadata stripping described in source review | Agent 3 |
| Eight-image limit | API/service enforced; not a DB CHECK | Agent 3; decide if DB enforcement is required |
| Ordering and cover | API logic plus partial unique DB index | Agent 3 + Agent 2 |
| Public visibility | Active listing/shop/seller/product/category checks | Agent 3 |
| Alternative text | Required on image/video link; update endpoint exists | Agent 3 + Agent 4 UI |
| Thumbnail/derivative generation | **Missing**: no variant model/key, dimensions, derivative manifest, processing state or generated object lifecycle identified | Agent 3 processing/storage; Agent 2 schema; Agent 4/consumer UI |
| Derivative retry/idempotency | No durable processing state/retry contract identified | Agent 3; Owner policy if needed |
| Video file/short clip | Not implemented; SRS labels this Could Have | Future scope; do not block Must Have thumbnail completion on it |
| Object storage production readiness | Managed provider, durability, backup/restore and lifecycle evidence not established by this review | Owner/operations + Agent 3 |
| RLS/grants | ListingMedia migration does not itself establish a complete later-table RLS/grant posture; historical lockdown migration predates these tables; live target table/privilege evidence incomplete | Agent 2; production operator evidence |

### 3.5 Test evidence

Historical PR descriptions / tracker evidence:
- PR #28 final CI run **50290165121** reported success; PR body says final head passed. Tests include owner attachment, eight-image limit, cover/order, video host, public visibility and cleanup retention.
- PR #29 CI run **50293977169** reported success; includes API/Web typechecks, lint, unit tests, API/browser E2E and production builds, plus legacy payload normalization tests.
- `apps/api/src/seller/listings-media.spec.ts` is the named service test source in Report B.
- No tests were rerun in this reconciliation. The above is historical reported CI evidence, not a new execution.

**Status: PARTIAL.** The generated thumbnail/size criterion is still missing. Keep the existing status; do not upgrade to VERIFIED.

## 4. FR-SEL-009 — Seller Brand Suggestion reconciliation

### 4.1 SRS requirement

SRS v1.0, §2.2, page 31 (printed page 30), FR-SEL-009 is Must Have / Phase 1:
- seller chooses category, subcategory and brand or suggests a missing brand;
- seller selects from a search list and fills category attributes, or submits a suggestion;
- while a suggestion is pending, listing remains draft until resolution or an existing value is chosen;
- required category attributes must be filled before publishing;
- publish without required attributes is refused and missing field names are returned.

This is not satisfied merely by an Admin being able to create a Brand or by a Product approval workflow.

### 4.2 Baseline schema and API evidence (Agent 2 Report C)

Reviewed paths:
- `prisma/schema.prisma`
- `apps/api/src/seller/listings.service.ts`
- `apps/api/src/seller/listings.controller.ts`
- `apps/api/src/seller/dto/listing.dto.ts`
- `apps/api/src/admin/admin-catalogue.service.ts`
- `apps/api/src/admin/admin-catalogue.controller.ts`
- `apps/api/src/catalogue/public-catalogue.service.ts`
- `docs/SRS_IMPLEMENTATION_STATUS.md`

Report C records:
- `Brand`: UUID, unique name (VARCHAR 80), optional Bangla name, active flag, Product relation.
- `Product.brandId`: nullable FK to Brand; product status includes PENDING/ACTIVE/REJECTED; product attribution through `createdById`.
- Seller product DTO accepts optional `brandId`; service checks the supplied brand exists and is active.
- New product proposal can be PENDING, but this is the product-review lifecycle, not a seller brand suggestion.
- Admin brand creation exists in the reviewed baseline and is audited; the reviewed baseline does not contain a seller brand suggestion entity or lifecycle.

### 4.3 Agent 3 backend lifecycle reconciliation

Agent 3's PR #41 report confirms ownership of NestJS APIs, DTOs, guards, services and lifecycle behavior, but it does not contain a specific FR-SEL-009 brand-suggestion lifecycle review. It also says the exact J-01–J-14 report is not recovered. Report C's source review is therefore the specific backend evidence for this requirement.

Observed gaps:
- no seller suggestion record or submitter/seller attribution;
- no pending/approved/rejected brand-suggestion state machine;
- no reviewer identity, decision timestamp, rejection reason or resolution/merge target;
- no API/UI contract for a seller to submit, view, edit, withdraw or reuse a suggestion;
- no durable alias/synonym mapping to prevent repeated suggestions for the same real brand;
- no explicit listing draft linkage/block reason for a pending brand suggestion;
- no evidence that required-attribute validation returns field names in every publishing path (needs targeted acceptance evidence).

### 4.4 Agent 4 UI and PR #40 reconciliation

Agent 4's PR #41 status and PR #40 body establish:
- PR #40 is an open Draft branch, not merged implementation.
- It proposes Admin category hierarchy/reorder/product movement, brand administration including merge, and attribute management with bilingual UI and audit rows.
- Its PR body reports CI run **50521207012** success, but this is a PR-body claim at the recorded head, not fresh CI verification in this review.
- PR #40 explicitly lists the seller brand/attribute suggestion queue as deferred and requiring a new table; synonym administration is also not built.
- The PR #40 body says Admin MFA dependency on PR #31 remains, and it is not yet VERIFIED.

Thus PR #40 may improve Admin management of existing Brands but does not satisfy the seller-submitted suggestion lifecycle. Do not count its open-PR brand merge as merged-main functionality.

The exact Agent 4 Seller/Admin UI Acceptance Audit remains **NOT RECOVERED — VERIFICATION BLOCKED**. No complete screen-by-screen acceptance, accessibility, mobile, loading/error/empty/409 or test-to-SRS matrix is available.

### 4.5 Data integrity, ownership and unresolved policy

Current exact-name uniqueness on `Brand.name` does not by itself establish canonical duplicate prevention across case, whitespace, punctuation, Bangla/Unicode normalization or aliases. Do not silently impose normalization rules.

Before designing a suggestion table/API, Owner decisions are required for:
1. suggestion entity independent of Product vs linked to a draft Product/Listing;
2. uniqueness and normalization policy, including Bangla/Unicode and aliases;
3. whether same-name suggestions are shared, merged, rejected or linked to an existing Brand;
4. who may submit, see, edit, withdraw, reuse or resolve suggestions;
5. reviewer role and required rejection reason / appeal path;
6. implement the SRS-mandated draft/publish block while a brand suggestion is pending, and clear that block when the seller chooses an existing Brand; Owner clarification is needed only for edge cases or exceptions not specified by the SRS;
7. audit retention and immutable decision history;
8. whether admin merge should preserve source-brand alias history rather than deleting the source identity.

### 4.6 Test evidence

- Existing product/listing tests may exercise valid brand selection and product lifecycle, but no dedicated seller brand-suggestion lifecycle test suite was found in Report C's reviewed sources.
- PR #40 reports Admin catalogue E2E coverage for brand merge and other admin operations, but the PR is unmerged and the tests do not implement seller suggestion queue coverage.
- No dedicated tests for duplicate suggestions, concurrent same-brand submissions, approval/rejection, attribution, withdrawal, draft publish blocking, alias resolution or audit history are evidenced.
- No tests were rerun in this reconciliation.

**Status: PARTIAL.** Existing brand selection/admin creation and category attribute foundation do not fulfil the SRS seller suggestion workflow.

## 5. Admin MFA runtime identity — status and operator checklist

**Final status must remain exactly: `UNVERIFIED — OPERATOR EVIDENCE REQUIRED`.**

No authorized diagnostic was executed through the already-running production NestJS process and its injected PrismaService. The prior Report A's source review is not runtime identity evidence. Do not substitute:
- PostgREST / Supabase Data API identity;
- Supabase SQL Editor or DBA connection;
- CI disposable PostgreSQL;
- local development or a new standalone process;
- Vercel Next.js deployment identity;
- a separate psql connection.

### 5.1 Operator capture checklist

Operator must use a reviewed, temporary, secret-free diagnostic path inside the running NestJS process that injects the existing shared `PrismaService`. Do not add a new client or connect using a copied URL. Use a pinned connection / single transaction for the related queries if transaction pooling may be present.

Capture and return:
- [ ] UTC capture time and diagnostic correlation ID.
- [ ] Service/environment, region, deployment ID and commit SHA.
- [ ] Instance/container/pod identifier, process ID and process start time.
- [ ] Explicit confirmation diagnostic executed via the already-running NestJS process and injected PrismaService.
- [ ] Whether capture was inside a transaction and verified pooler mode (direct/session/transaction); do not infer mode from IP.
- [ ] `current_database()`, `session_user`, `current_user`, `current_role`, `current_setting('role', true)`.
- [ ] `application_name`, server/client address and port, backend PID.
- [ ] Same-backend `pg_stat_activity` metadata (no query text).
- [ ] Role attributes: LOGIN, SUPERUSER, INHERIT, CREATEROLE, CREATEDB, REPLICATION, BYPASSRLS.
- [ ] Membership edges and ADMIN/INHERIT/SET options; effective membership/USAGE for relevant roles.
- [ ] Database/schema privileges and table owner/RLS/FORCE RLS/effective privilege evidence for AdminMfa, UserSession, AuditLog, LoginAttempt and User.
- [ ] Applicable RLS policy metadata, where visible to the runtime identity.

Do not collect or return DATABASE_URL, host credentials, tokens, encryption keys, env dumps, SQL query text, request bodies or personal data. If the runtime cannot read catalog evidence, record the exact permission limitation and request a separate operator DBA catalog extract, clearly labelled **DBA evidence**, never as runtime identity.

### 5.2 Safe capture query set

Use the exact query set and interpretation notes in `docs/reports/A_ADMINMFA_RUNTIME_IDENTITY_EVIDENCE_REPORT.md` in this PR. It captures identity and metadata only; do not modify roles, grants, memberships, ownership, RLS or data. Run the first identity query and the backend metadata query on the same pinned connection/transaction.

### 5.3 Decision gate

Only after evidence is reviewed may the Owner consider whether an existing restricted role (Option B) is suitable or a dedicated restricted role (Option C) is necessary. This reconciliation makes no selection and authorizes no change. A service_role/postgres/table-owner/BYPASSRLS runtime must not be described as least privilege.

## 6. Cross-agent ownership and dependencies

| Work item | Primary owner | Dependencies / consultation |
|---|---|---|
| Listing upload/media API, thumbnail processing and lifecycle | Agent 3 | Agent 2 schema/storage constraints; Agent 4 seller UX; Agent 1 consumer gallery requirements |
| ListingMedia/StoredFile schema, indexes, constraints, RLS/grants | Agent 2 | Agent 3 service transaction and storage lifecycle |
| Seller media manager, upload progress/errors/reorder/cover/alt text | Agent 4 | Agent 3 API contract; Agent 2-backed fields |
| Customer/public media gallery and fallback behavior | Agent 1 / consumer frontend owner per task assignment | Agent 3 response contract; Agent 4 seller content flow |
| Brand suggestion API, validation, review and audit lifecycle | Agent 3 | Agent 2 persistence constraints; Agent 4 admin/seller UI; Owner policy |
| Brand suggestion schema, unique/partial constraints, audit relation, RLS/grants | Agent 2 | Agent 3 lifecycle; Owner duplicate/retention policy |
| Seller suggestion and Admin review UI | Agent 4 | Agent 3 API; Agent 2 field/enum contract; Owner decision register |
| Admin MFA production identity evidence | Authorized production operator; Agent 2 reviews DB evidence | Agent 3 runtime instrumentation path; Owner approves any later change |
| Policy / lifecycle decisions | Owner | Agent 1–4 evidence |

Agent 1's current report is a customer frontend coordination snapshot and does not replace a seller media UI acceptance report. Agent 4's exact UI audit is missing. Agent 3's exact J-01–J-14 report is missing.

## 7. Test and acceptance coverage matrix

| Requirement / control | Existing evidence | Gap / next evidence needed |
|---|---|---|
| FR-SEL-008 upload validation | PR #28 tests and Report B source review | Preserve CI evidence; test MIME spoof/oversize/malformed files against final integrated branch if changed |
| FR-SEL-008 seller ownership | PR #28 named ownership/cross-seller tests | Add explicit API E2E and RLS/role evidence where required |
| FR-SEL-008 reorder/cover/eight-image cap | PR #28 named service tests; DB partial unique cover | Race/concurrency test and confirm behavior under concurrent attach/reorder |
| FR-SEL-008 public gating | PR #28 tests/report | Matrix of every inactive/deleted/rejected parent state; cache invalidation |
| FR-SEL-008 thumbnail variants | No implementation evidence | SRS-aligned generated-size tests, metadata/dimension/format checks, failure/retry/idempotency and cleanup |
| FR-SEL-009 existing brand selection | Baseline service/DTO source review | Seller API/UI integration test with inactive/missing/cross-tenant brand |
| FR-SEL-009 required attributes | Existing category attribute/product workflow; SRS acceptance explicit | Verify publish returns all missing field names in stable API/UI contract |
| FR-SEL-009 suggestion lifecycle | No baseline entity/API/test found | Submit/list/edit/withdraw, duplicate/concurrency, approve/reject, audit and publish-block tests |
| FR-SEL-009 alias/merge | PR #40 open-PR brand merge claim | Test on merged final head; preserve alias history per Owner policy |
| Admin MFA runtime identity | Source-only Report A | Operator runtime capture; exact evidence checklist above |
| RLS/grants | Historical migrations and partial source review | Runtime identity + catalog evidence for exact live target; no substitute identity |

## 8. Global constraints and decision preservation

- Preserve D1–D18 and R-01–R-05 exactly as already recorded in approved Owner context and PR #41 alignment. This report does not redefine them.
- D17 remains blocked for dependent Checkout/Order/Payment/Reservation implementation until the exact approved Physical Schema Specification V2 and complete Payment & Reservation Technical Contract v1 are recovered, provenance/version/completeness verified, and the required Owner gates are met. This report does not reconstruct either document.
- PR #35 and PR #36 are both open Draft PRs. Their migrations share the timestamp `20261218210000` and independently create overlapping objects with incompatible definitions: both create `SellerOrder` and `OrderItem`, while PR #35 creates `CustomerOrder` and PR #36 creates `Checkout`; both define `SellerOrderStatus` with different enum values and define different columns/relations for the shared tables. Applying both migration files in one migration history would collide (at minimum on the enum/table names). PR #35's current description says it consolidated selected useful schema work from PR #36 into its own `CustomerOrder` design, while PR #36 remains open and untouched. Treat PR #35 as the consolidation candidate and PR #36 as a competing, non-mergeable schema proposal unless a fresh schema/contract review explicitly reconciles them. This is a verified migration compatibility conflict, not merely a timestamp collision. No migration was run and no PR was changed/closed.
  > **Correction (24 Dec 2026, OWNER DECISION; original text above preserved as historical evidence):** the statements above that treat PR #35 as the consolidation candidate and PR #36 as a competing proposal are superseded by the authoritative D1/D2/D4 register (PR #41, `docs/SMARTMART_CENTRAL_DOCUMENTATION_INDEX.md` §3.1). Per that register: D1 Checkout → Order → OrderItem; D2 one Order per distinct `(checkoutId, shopId, branchId)`; D4 PR #36 is the logical starting point but **not approved unchanged**, and PR #35 is **not** a competing migration lineage. The verified fact that the two migration files collide on object names is unchanged; it means they must not be applied together, not that #35 is the preferred base. PR #57's Order/SubOrder/OrderItem is interim/superseded. No new Owner decision is introduced; any consolidation proposal still needs reconciliation against D1/D2 and explicit Owner approval.
- Admin MFA runtime identity remains unverified until the operator evidence is collected through the live NestJS PrismaService.
- Any new schema, migration, runtime, security-boundary, shared DB, merge or deployment work requires separate authorization.

## 9. Work performed and explicit non-actions

Read-only retrieval/reconciliation only:
- fetched PR #50 metadata and discussion;
- fetched Agent 1/3/4 coordination reports and SRS cross-report alignment from PR #41 branch;
- reviewed PR #28/#29 merged metadata and descriptions, PR #40 open Draft metadata/description, and Reports B/C;
- retrieved SRS FR-SEL-008/009 text from SRS v1.0 page 31.

Not performed:
- no application source, schema, migration, config, policy or workflow edits; this reconciliation report itself received a documentation-only correction after the initial read-only review;
- no shared/production DB reads through runtime (operator capture still outstanding), no DB writes;
- no role/grant/membership/ownership/RLS changes;
- no test/build/CI rerun;
- no PR merge, close, promotion or deployment.

**Conclusion:** cross-agent reconciliation is documented to the extent supported by available records. Missing exact Agent 1/3/4 originals and lack of live operator evidence remain explicit limitations. Keep PR #50 Draft and unmerged.


## 10.1 Current-main and PR-branch follow-up — 22 December 2026

A follow-up read-only verification was performed against remote `main` at `850eb834d68f82e5312d61d8fc522a17ad2c2bfa` and the then-current PR #50 head `6d93335187622c646f7c86accb832fe7147ae6eb`. A later PR #50 documentation commit advanced the branch head to `9d6be1a7a04b1bcef38065082eb50ddbe2614159`; this report correction is being committed against that latest head.

Current-main source revisions relevant to this reconciliation:
- `apps/api/src/admin/admin-catalogue.controller.ts`: `94509cd6708fc1c0942af79a25cb52ef2df948fe`
- `apps/api/src/configure-app.ts`: `86e360478dfa65ebfb1a70e496ff4b81fee032d9`
- `apps/api/src/admin/admin-catalogue.service.ts`: `5ae4ed9c070b766d2cf9594d1f7469e43aac815e`
- `apps/api/src/seller/listings.service.ts`: `fe123e69b202180457bd6845fce40f5a3582554c`
- `apps/api/src/app.module.ts`: `7d1a6ede309fb498876675107376f2b2815a1944`
- `prisma/schema.prisma`: `1981ba5dbfe7d81cc72faaaee05acbd275400eeb`
- `docs/SRS_IMPLEMENTATION_STATUS.md`: `b9da9b13fb61db530c3d5516cdf9c1cd7e445501`

Current `main` includes `OrdersModule` in `AppModule` and Prisma `Order` / `OrderItem` models. This is repository-state evidence only. It does **not** establish approval for dependent Checkout/Order/Payment/Reservation implementation and does not satisfy the D17 gate. D17 remains **NOT GRANTED** until the exact approved Physical Schema Specification V2 and complete Payment & Reservation Technical Contract v1 are recovered and approval is verified.

PRs #35 and #36 were rechecked live and both remain open Draft and unmerged. Their same-timestamp migration files were fetched from their respective branch heads. The SQL definitions demonstrably collide: both create `SellerOrderStatus`, `SellerOrder` and `OrderItem` with incompatible enum/table definitions; PR #35 creates `CustomerOrder`, whereas PR #36 creates `Checkout`. PR #35's current PR description says it consolidated selected useful schema work from PR #36 into its own single `CustomerOrder` / `SellerOrder` / `OrderItem` model and migration; PR #36 remains open and untouched. Therefore the earlier concern is now confirmed as an actual incompatible migration/schema overlap if both are integrated, not just a shared timestamp. PR #35 is the stated consolidation candidate; PR #36 must not be merged alongside it without a new explicit reconciliation. No merge, close, migration execution or database change was performed. The D17 approval gate remains binding regardless.

> **Correction (24 Dec 2026, OWNER DECISION; original text above preserved as historical evidence):** the statements above that treat PR #35 as the consolidation candidate and PR #36 as a competing proposal are superseded by the authoritative D1/D2/D4 register (PR #41, `docs/SMARTMART_CENTRAL_DOCUMENTATION_INDEX.md` §3.1). Per that register: D1 Checkout → Order → OrderItem; D2 one Order per distinct `(checkoutId, shopId, branchId)`; D4 PR #36 is the logical starting point but **not approved unchanged**, and PR #35 is **not** a competing migration lineage. The verified fact that the two migration files collide on object names is unchanged; it means they must not be applied together, not that #35 is the preferred base. PR #57's Order/SubOrder/OrderItem is interim/superseded. No new Owner decision is introduced; any consolidation proposal still needs reconciliation against D1/D2 and explicit Owner approval.

PR #50 contains six commits; the five original report commits were in order: `6c0c54c3ab6d5e61127da3188212f1de46fe9576`, `871899375a4399ded4a2768f9274fb5fa25b6751`, `cdd598a715e5ae5b9f1f27981626d296e5473ae1`, `a5ed74301883360953acb1b93fde139d33b50f89`, and `6d93335187622c646f7c86accb832fe7147ae6eb`. Their messages respectively add the Admin MFA evidence report, FR-SEL-008 report, FR-SEL-009 report, cross-agent reconciliation, and Owner Decision Register. The sixth commit is `9d6be1a7a04b1bcef38065082eb50ddbe2614159`, which corrects the route/source-SHA/current-main notes and updates the PR description. The branch is based on `6b2a89336dd7c3a8b0057329bb446dab5df03cc2`; current `main` has advanced to `850eb834d68f82e5312d61d8fc522a17ad2c2bfa`. Do not claim local working-tree cleanliness or infer local uncommitted state from remote GitHub metadata.

The branch's `.github/workflows/smartmart-ci.yml` explicitly ignores changes under `docs/**` and `**/*.md` for `pull_request` events. Therefore a documentation-only push will not trigger the full integration CI. The workflow includes disposable-PostgreSQL migrations, API/web typechecks, lint, unit and E2E tests, and production builds, but no run of those checks is claimed by this documentation update. `workflow_dispatch` is declared in the workflow; no connected GitHub action available in this session can dispatch it, so an authorized operator must start it from GitHub Actions UI on this branch to obtain fresh execution evidence.

No application code, schema, migration, workflow, RLS, grants, role, ownership, runtime configuration, shared/production database, or deployment was changed. No tests or builds were executed in a local checkout because no local repository workspace was available. FR-SEL-008 and FR-SEL-009 remain PARTIAL; Admin MFA runtime identity remains UNVERIFIED; LMD-01..06, BSD-01..09 and MFA-01..05 remain open. D1–D18 and R-01–R-05 are preserved.


## 10.2 Correction — 22 December 2026

The PR #35/#36 migration compatibility statement above was revalidated directly against both branch migration files and live PR metadata. Both PRs are still open Draft and unmerged. The migration SQL uses the same timestamp and creates conflicting shared object names with incompatible definitions. PR #35's description explicitly says it consolidated selected useful schema work from PR #36 into the PR #35 single-order aggregate; PR #36 remains untouched. The appropriate disposition is therefore **do not integrate both**; retain PR #35 as the consolidation candidate and require a fresh contract/schema review before any PR #36 integration. This is documentation evidence only and does not authorize merge, closure, migration execution or database changes.

> **Correction (24 Dec 2026, OWNER DECISION; original text above preserved as historical evidence):** the statements above that treat PR #35 as the consolidation candidate and PR #36 as a competing proposal are superseded by the authoritative D1/D2/D4 register (PR #41, `docs/SMARTMART_CENTRAL_DOCUMENTATION_INDEX.md` §3.1). Per that register: D1 Checkout → Order → OrderItem; D2 one Order per distinct `(checkoutId, shopId, branchId)`; D4 PR #36 is the logical starting point but **not approved unchanged**, and PR #35 is **not** a competing migration lineage. The verified fact that the two migration files collide on object names is unchanged; it means they must not be applied together, not that #35 is the preferred base. PR #57's Order/SubOrder/OrderItem is interim/superseded. No new Owner decision is introduced; any consolidation proposal still needs reconciliation against D1/D2 and explicit Owner approval.

The PR #50 report branch head at the time of this correction is `9d6be1a7a04b1bcef38065082eb50ddbe2614159`. The PR remains open and Draft. Documentation-only changes continue to be excluded from automatic pull-request CI; manual `workflow_dispatch` remains operator action.

## 11. Addendum — alignment with `main` `ab9c587` (24 December 2026)

Labels used: **VERIFIED FACT** (read from `origin/main` `ab9c587` or live PR metadata on 24 Dec 2026), **OWNER DECISION** (stated by the Owner, 24 Dec 2026 14:51), **PROPOSAL**, **UNRESOLVED**. This addendum supersedes any conflicting statement in §§9–10.2; those sections are preserved unchanged as history. Documentation only; no tests or builds were run for it.

### 11.1 Current-main facts
- VERIFIED FACT: `origin/main` is `ab9c587` (merge of PR #74). PR #31 is merged; PR #36 is closed unmerged; PR #57 (Order/SubOrder/OrderItem) is merged; PR #35 is open Draft.
- VERIFIED FACT: admin controllers on main use `@UseGuards(AuthGuard, RolesGuard, AdminMfaGuard)` with `@Roles('ADMIN')` (for example `admin-catalogue.controller.ts`, `admin.controller.ts`). Earlier statements that admin controllers use only AuthGuard+RolesGuard are no longer true on main.
- VERIFIED FACT: `AdminMfaService` on main is a stub. `assertSessionVerified` validates the session and then throws 401 ("Complete administrator authenticator verification to continue."); `enable` and `verifySession` throw ConflictException; `setup` only generates a secret and writes an audit row. Every `AdminMfaGuard` route is therefore unreachable. (At `4de4173` the same method threw 403.)
- OWNER DECISION: the stub is a regression, not the final SRS state; restoring it belongs in a separate fix PR. UNRESOLVED: who fixes it and when; the last full implementation seen in history is `2c6ab48:apps/api/src/admin/admin-mfa.service.ts`.
- VERIFIED FACT: main keeps the refresh cookie at path `/` (OWNER DECISION: keep `/`). PR #70's runtime diagnostic stays default-off (`ADMIN_MFA_RUNTIME_DIAGNOSTIC_ENABLED=false`) and role-guarded only (OWNER DECISION).
- UNRESOLVED: which Prisma schema built the deployed client (`prisma/schema.prisma` vs `apps/api/prisma/schema.prisma`). The Owner names the root schema authoritative; provenance of the deployed client remains UNVERIFIED. Admin MFA runtime identity (MFA-01..05) remains UNVERIFIED.

### 11.2 Order architecture
- OWNER DECISION: the D1/D2/D4 register (`docs/SMARTMART_CENTRAL_DOCUMENTATION_INDEX.md` §3.1 on PR #41) overrides discrepancies in this Report D. Canonical shape: Checkout → Order → OrderItem; one Order per distinct `(checkoutId, shopId, branchId)`; PR #36 is the logical starting point, not approved unchanged; PR #35 is not a competing lineage; PR #57's Order/SubOrder/OrderItem is interim/superseded.
- OWNER DECISION: R-02 applies per OrderItem.
- Consequence: the #35/#36 "competing / consolidation candidate" wording in §§8, 10.1 and 10.2 is superseded by the register and carries an inline correction note; the original text is retained as history.
- UNRESOLVED / BLOCKED: `SMARTMART_PHYSICAL_SCHEMA_SPECIFICATION_V2.md` and the complete Payment & Reservation Technical Contract v1 are NOT RECOVERED. D17 remains conditional implementation authorization only, not schema, migration, merge or deploy approval. Dependent FR rows stay BLOCKED (see `docs/reports/SRS_TRACEABILITY_MATRIX.md` in PR #75).

### 11.3 Corrections to this report
1. The claim of "16 of its admin tests" is unsupported and is withdrawn.
2. Header SHAs: the reviewed PR #50 head for this addendum is `be65bf9`; earlier heads cited in §10 are historical.
3. Where §§9–10 say production behaviour or RLS was not examined, a read-only Supabase inspection has since been recorded in `docs/reports/SUPABASE_RLS_MIGRATION_VERIFICATION.md` (PR #75): RLS off on 28 of 41 public tables; applied checksums match the repo files in CRLF form. Cause UNRESOLVED.

### 11.4 Non-actions
No code, schema, migration, workflow, RLS, grant, role, env, production data or deployment was changed. SRS statuses are unchanged: FR-SEL-008 and FR-SEL-009 remain PARTIAL.
