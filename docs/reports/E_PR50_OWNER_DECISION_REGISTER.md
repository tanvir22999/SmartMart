# SmartMart — PR #50 Owner Decision Register

**Review date:** 21 December 2026 (Asia/Dhaka)  
**Repository:** `tanvir22999/SmartMart`  
**Related reconciliation:** `docs/reports/D_PR50_CROSS_AGENT_TECHNICAL_RECONCILIATION.md`  
**Status:** Open decisions only; this register does not approve implementation or amend existing Owner policy.

## 1. Binding preservation

The existing Owner-approved D1–D18 and R-01–R-05 register remains authoritative. This document does not restate or alter those decisions.

**D17 gate:** remains blocked for dependent Checkout/Order/Payment/Reservation implementation until the exact approved `SMARTMART_PHYSICAL_SCHEMA_SPECIFICATION_V2.md` and complete Payment & Reservation Technical Contract v1 are available and their provenance, version, completeness and approval verified. Do not reconstruct either source from summaries, PR descriptions or V5.

## 2. FR-SEL-008 — Listing Media decisions

| ID | Owner decision required | Why it matters | Technical owners / dependencies | Current evidence / test gap |
|---|---|---|---|---|
| LMD-01 | Define required thumbnail variants (dimensions, crop/fit behavior, format, quality, responsive breakpoints). | SRS says sizes/thumbnails are generated but does not define a complete variant matrix in the reviewed excerpt. | Owner sets product policy; Agent 3 processing/API; Agent 2 persistence; Agent 4 UI; Agent 1 consumer use | No variant metadata/manifest or generation pipeline found; no variant acceptance tests |
| LMD-02 | Decide whether originals are retained and how derivative object keys are versioned/invalidated. | Needed for regeneration, cache safety, rollback and replacement. | Owner; Agent 2 storage metadata; Agent 3 storage lifecycle | Current StoredFile/ListingMedia model records source file only; no derivative lifecycle evidence |
| LMD-03 | Define thumbnail failure behavior: block publication vs allow original-only, retry budget, terminal failure visibility. | Determines listing readiness and UI/API error states. | Owner; Agent 3 job orchestration; Agent 4 seller UX | No processing state, retry/idempotency or failure-state test evidence |
| LMD-04 | Confirm whether 8-image/5 MB limits require database enforcement in addition to service validation. | Current cap is service-level; database protects one cover, one video link and unique file attachment. | Owner; Agent 2 constraint design; Agent 3 transactional enforcement | No DB check for count; concurrency acceptance needed |
| LMD-05 | Confirm video-file/short-clip scope and limit. | SRS explicitly marks video upload Could Have and labels 30 MB proposed. | Owner; later Agent 3/2/4 planning | Not implemented; not a Must Have blocker for thumbnails |
| LMD-06 | Confirm production object storage durability, backup/restore, retention and orphan reconciliation requirements. | Public/private media availability and privacy depend on operational lifecycle. | Owner/operations; Agent 3 storage; Agent 2 DB evidence | Managed production storage and backup/reconciliation evidence not established |

## 3. FR-SEL-009 — Brand Suggestion decisions

| ID | Owner decision required | Why it matters | Technical owners / dependencies | Current evidence / test gap |
|---|---|---|---|---|
| BSD-01 | Should a suggestion be standalone, or linked to a draft Product/Listing? | Determines aggregate ownership, lifecycle and whether one suggestion can be reused by multiple sellers. | Owner; Agent 2 schema; Agent 3 API; Agent 4 UI | No suggestion entity exists in reviewed baseline |
| BSD-02 | Define canonical brand-name normalization (case, whitespace, punctuation, Bangla/Unicode normalization). | Exact `Brand.name` uniqueness does not prevent semantic duplicates. | Owner; Agent 2 unique/index strategy; Agent 3 validation/search | No normalization or duplicate-resolution policy evidenced |
| BSD-03 | Define duplicate/alias policy: merge, reject, map to existing Brand, retain aliases, or allow separate brands. | Avoids duplicate catalogue identities and preserves historical references. | Owner; Agent 2 constraints/relations; Agent 3 lifecycle; Agent 4 Admin UI | PR #40 proposes merge but remains open Draft; alias history is not established |
| BSD-04 | Define submitter access: who may submit, list, view status, edit, withdraw and reuse a suggestion. | Required for tenant isolation and seller experience. | Owner; Agent 3 authorization; Agent 2 RLS/grants; Agent 4 UI | No seller suggestion API or attribution table |
| BSD-05 | Define reviewer role, approval/rejection semantics, required rejection reason and appeal/resubmission path. | Establishes auditable moderation lifecycle. | Owner; Agent 3 Admin API; Agent 2 audit schema; Agent 4 Admin UI | No suggestion state machine/reviewer fields or dedicated tests |
| BSD-06 | Implement the SRS-mandated behavior: a listing remains draft while its brand suggestion is pending; choosing an existing Brand or resolving the suggestion clears that pending condition. Owner clarification is needed only for edge cases/exceptions not specified by the SRS. | This is a Must Have / Phase 1 requirement, not an optional policy choice. | Agent 3 publish validation; Agent 2 relation/constraint; Agent 4 UI; Owner only for unspecified exceptions | No suggestion-to-draft linkage or explicit blocking reason found |
| BSD-07 | Define audit retention and immutability for submit/edit/withdraw/approve/reject/merge actions. | Preserves attribution and decision history. | Owner; Agent 2 audit persistence; Agent 3 service; Agent 4 review UI | Existing Admin brand create is audited; full suggestion decision history absent |
| BSD-08 | Define required category-attribute validation response contract and UI presentation. | SRS requires refusal with field names; all missing fields should be identifiable. | Owner; Agent 3 DTO/error contract; Agent 4 UI; Agent 2 category attribute model | Existing category attributes exist; one-to-one SRS acceptance evidence not established |
| BSD-09 | Confirm whether a seller suggestion can be shared/reused by other sellers before approval and whether suggestions are visible publicly. | Controls cross-tenant information leakage and moderation abuse. | Owner; Agent 3 auth; Agent 2 RLS; Agent 4 UX | No policy or implementation evidence |

## 4. Admin MFA runtime identity decision gate

| ID | Required action / decision | Owner / evidence provider | Status |
|---|---|---|---|
| MFA-01 | Operator captures actual `session_user/current_user/current_role` through the already-running NestJS process and injected PrismaService, with same-backend metadata. | Authorized production operator; Agent 3 provides safe instrumentation path; Agent 2 reviews DB evidence | **OPEN — UNVERIFIED — OPERATOR EVIDENCE REQUIRED** |
| MFA-02 | Capture role attributes, role memberships including SET/INHERIT/ADMIN options, effective role membership, schema/table privileges, owners, RLS/FORCE RLS and visible policies. | Operator through runtime identity; DBA extract separately labelled if runtime cannot read catalogs | OPEN |
| MFA-03 | Record secret-free deployment correlation and verified pooler mode. | Production operator | OPEN |
| MFA-04 | After reviewing exact evidence, decide whether an existing restricted role (Option B) is suitable or whether a dedicated restricted role (Option C) should be designed. | Owner, advised by Agent 2/3 | NOT DECIDED |
| MFA-05 | Any later role/grant/ownership/RLS/runtime change requires separate explicit approval and change plan. | Owner | NOT AUTHORIZED |

**Never** substitute SQL Editor, PostgREST, CI, local, Vercel Next.js or standalone psql identity for the running NestJS PrismaService identity.

## 5. Cross-agent evidence requests

| Request | Agent | Required deliverable | Status |
|---|---|---|---|
| X-01 | Agent 1 | Exact final customer/frontend API gap matrix and any consumer-gallery findings relevant to ListingMedia; identify source SHA and test mapping | Existing coordination summary available; exact final report **NOT RECOVERED** |
| X-02 | Agent 3 | Exact J-01–J-14 backend lifecycle report; FR-SEL-008 thumbnail pipeline/processing findings; FR-SEL-009 suggestion API/lifecycle findings and test inventory | Coordination summary available; exact J-01–J-14 **NOT RECOVERED** |
| X-03 | Agent 4 | Exact Seller/Admin UI Acceptance Audit for media manager and brand suggestion/review screens, including responsive/accessibility and named tests | Coordination summary available; exact audit **NOT RECOVERED** |
| X-04 | Authorized operator | Admin MFA runtime identity evidence checklist from Report A / reconciliation | **OPERATOR EVIDENCE REQUIRED** |

## 6. Test coverage and acceptance gaps to close after Owner decisions

### FR-SEL-008
- upload spoofed MIME/extension, malformed images, oversize, expired and reused file cases;
- concurrent attachment/reorder and eight-image cap;
- cover uniqueness under concurrency;
- generated thumbnail dimensions/format/quality and responsive selection;
- derivative generation failure/retry/idempotency and cleanup;
- public visibility across inactive/deleted/rejected parent states;
- object deletion retry, orphan reconciliation, backup/restore.

### FR-SEL-009
- existing brand selection, inactive/missing brand and required attribute validation returning all field names;
- submitter attribution and seller isolation;
- duplicate and concurrent same-name suggestions;
- approve/reject/reason/resubmit/withdraw;
- merge to existing brand and alias history;
- pending suggestion publication block and choosing existing brand to clear it;
- immutable audit history and RLS/privilege isolation.

No test in this register has been executed as part of the PR #50 reconciliation.

## 7. Decision / approval log

| Decision ID | Owner answer | Date | Evidence / reference |
|---|---|---|---|
| LMD-01..06 | Pending | — | — |
| BSD-01..09 | Pending | — | — |
| MFA-01..05 | Pending | — | — |

**No defaults are assumed.** Until Owner decisions are recorded, keep FR-SEL-008 and FR-SEL-009 PARTIAL and keep Admin MFA runtime identity UNVERIFIED.
