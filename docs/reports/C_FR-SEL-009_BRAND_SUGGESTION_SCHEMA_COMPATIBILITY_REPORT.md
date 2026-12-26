# Workstream C — FR-SEL-009 Seller Brand Suggestion Schema Compatibility Report

**Repository:** `tanvir22999/SmartMart`  
**Review target:** `main`  
**Review date:** 21 December 2026  
**Scope:** Read-only Prisma/schema/API/migration compatibility review  
**Requirement status:** **PARTIAL — seller brand suggestion workflow missing**

## 1. Executive result

The existing catalogue supports selecting an existing active Brand and linking a Product to it through nullable `Product.brandId`. Brand names are globally unique in the current schema, and admin brand creation is audited.

The reviewed schema/API does not contain a seller-submitted brand suggestion model, seller attribution field for a brand suggestion, or a dedicated suggestion pending/approved/rejected lifecycle. Existing `Product.status` review is a product proposal workflow, not a brand suggestion workflow. It must not be treated as a substitute.

The SRS says sellers may suggest a missing brand and that a pending suggestion keeps the listing in draft until it is resolved or an existing value is chosen. This remains a material FR-SEL-009 gap.

## 2. Sources reviewed

At `main`:
- `prisma/schema.prisma`
- `apps/api/src/seller/listings.service.ts`
- `apps/api/src/seller/listings.controller.ts`
- `apps/api/src/seller/dto/listing.dto.ts`
- `apps/api/src/admin/admin-catalogue.service.ts`
- `apps/api/src/admin/admin-catalogue.controller.ts`
- `apps/api/src/catalogue/public-catalogue.service.ts`
- `docs/SRS_IMPLEMENTATION_STATUS.md`

Key source revisions observed:
- `prisma/schema.prisma`: `1981ba5dbfe7d81cc72faaaee05acbd275400eeb` (current `main` verification, 22 December 2026; this replaces the older 21 December observation)
- `listings.service.ts`: `fe123e69b202180457bd6845fce40f5a3582554c`
- `admin-catalogue.service.ts`: `5ae4ed9c070b766d2cf9594d1f7469e43aac815e`

## 3. SRS mapping

SRS v1.0, §2.2, page 30, FR-SEL-009 (Must Have, Phase 1):
- seller chooses category/subcategory/brand from search list or submits a missing-brand suggestion;
- while suggestion is pending, listing remains draft until suggestion is resolved or an existing value is chosen;
- required category attributes must be filled before publishing;
- publishing without a required attribute must be refused with field names.

Related mapping:
- P-090 maps name/category/subcategory/brand to FR-SEL-006 and FR-SEL-009.
- NFR-SEC-03 / NFR-SEC-05: role authorization and input security.
- NFR-DB-04: data integrity/auditability.

## 4. Verified schema facts

`Brand` currently contains:
- UUID primary key;
- `name` VARCHAR(80), globally unique;
- nullable `nameBn` VARCHAR(80);
- `isActive` Boolean default true;
- relation to `Product[]`.

`Product` contains:
- nullable `brandId` UUID FK to `Brand`;
- category FK, bilingual name, model, description, JSON attributes, status (`PENDING`, `ACTIVE`, `REJECTED`), nullable `createdById`;
- index `(categoryId, brandId)` and status index.

There is no `BrandSuggestion`/`SellerBrandSuggestion` model, no normalized-name uniqueness key, no suggestion status/reason/reviewer/review timestamp, no submitter/seller FK, and no attribution relation from suggestion to created Brand.

`Brand.name` uniqueness prevents exact database-level duplicates according to the stored string value. It does not by itself prevent case/whitespace/Unicode-normalization variants such as names differing only by capitalization, surrounding spaces or normalization form.

## 5. Verified API behavior

### Existing brand selection
- `NewProductDto` accepts optional `brandId`.
- `ListingsService.newVariant` checks that supplied brand exists and is active.
- Product is created with the selected `brandId` and `status: PENDING` when a seller proposes a new product.
- Existing product matching/search can filter by `brandId` and returns brand id/name.
- Public catalogue joins Product to Brand for display.

### Admin brand creation
- `POST /admin/brands` is protected by admin authentication/role guards. The application global prefix makes the client-facing path `/api/v1/admin/brands`.
- `AdminCatalogueService.createBrand` inserts a Brand and writes an AuditLog entry in a transaction.
- A unique violation is translated to a conflict response.
- This is an admin-created canonical brand workflow; it is not a seller suggestion workflow.
- No dedicated brand approve/reject endpoint, reviewer attribution, rejection reason, suggestion decision timestamp or merge/alias mapping was found.

### Product review is distinct
- Admin product queue lists Product rows by `Product.status`.
- Product approval/rejection updates Product status and audits the decision.
- Rejection requires a reason.
- This review is attached to Product, not to a brand suggestion; no evidence shows a pending brand suggestion is linked to the product or holds its listing in draft.

## 6. Lifecycle, uniqueness and authorization gaps

| Concern | Existing evidence | Gap |
|---|---|---|
| Suggestion submitter attribution | Product.createdById exists | No seller brand-suggestion record/actor attribution |
| Canonical brand linkage | Product.brandId FK | No pending suggestion relation or resolution link |
| Pending/approved/rejected | Product status exists | No brand suggestion status lifecycle |
| Approval/rejection actor/time/reason | Product decisions audited | No brand suggestion decision evidence |
| Duplicate prevention | `Brand.name` unique | No normalized/case-insensitive duplicate key or alias workflow |
| Seller authorization | BUSINESS guard and seller-scoped listing operations | No suggestion endpoint to authorize |
| Auditability | Admin Brand creation and Product decisions logged | No seller suggestion create/update/decision audit trail |
| Listing remains draft while pending | Listing publishing checks product/category/attributes | No pending brand-suggestion state to gate publication |
| Resolve to existing brand | Brand selection supported | No suggestion resolution/merge/alias operation |

## 7. Existing schema/migration compatibility

The current model can support the simple “select an existing active brand” path. It cannot represent the SRS “suggest missing brand and wait for resolution” path without additional schema/API workflow.

Potential design directions for a future proposal (not an approved schema):
- a dedicated `BrandSuggestion` entity with submitter/seller attribution, proposed name and normalized key, optional Bangla name, status, created/reviewed timestamps, reviewer, rejection reason and resolved `brandId`;
- a uniqueness strategy for pending duplicate suggestions using a normalized key and an appropriate partial unique index;
- an explicit link from the draft product/listing proposal to the pending suggestion, or a controlled resolution contract;
- admin approve/reject operations with audit records and deterministic resolution to an existing or newly created Brand.

The exact data model, normalization rules, whether sellers can reuse/subscribe to a suggestion, duplicate-merge behavior and product/listing publication behavior require Owner/SRS decisions before implementation.

## 8. RLS and effective access requirements

The historical `20261218113000_public_schema_rls_lockdown` migration enables RLS on the early business tables and revokes direct `anon`/`authenticated` grants. It does not include `Brand`, `Product` or later catalogue tables. The reviewed migration that adds ListingMedia also does not provide a general catalogue RLS policy. No dedicated later migration for BrandSuggestion exists in the reviewed main tree.

Earlier live Supabase inventory did not contain `Brand`, `Product`, `Attribute` or `AuditLog`; therefore the live project cannot establish effective RLS/ownership/grants for these tables. No live production access conclusion should be drawn.

The intended API-only model needs narrowly scoped NestJS runtime access to Brand (read; admin create/update as authorized), Product (read/write as seller/admin workflows require), category/attribute tables, listing/shop/seller tables and AuditLog. If the API role is subject to RLS, explicit trusted-backend policies must be designed and tested. Direct `anon`/`authenticated` access must remain denied unless separately approved and policy-backed.

## 9. Unverified assumptions

- Whether a brand suggestion workflow exists on an unreviewed branch or external service.
- Whether SRS intends seller suggestions to create a pending canonical Brand, a separate proposal, or a product proposal field.
- Exact name normalization/collation rules for duplicate prevention.
- Whether suggestions should be globally visible to all sellers and how an existing suggestion may be reused.
- Whether approval creates a new Brand or resolves to an existing Brand alias.
- Actual live production Brand/Product schema, ownership, RLS, policies and grants.

## 10. Recommendations and required Owner decisions

1. Keep FR-SEL-009 PARTIAL; do not classify Product review or admin Brand creation as completing seller brand suggestions.
2. Confirm canonical suggestion semantics: standalone suggestion vs pending Product-linked proposal.
3. Approve name normalization, duplicate/case/Unicode handling, pending uniqueness and alias/merge policy.
4. Define who can submit, view, reuse, edit or withdraw suggestions; define admin reviewer and rejection reason requirements.
5. Define how pending/rejected suggestions block publication and how choosing an existing brand clears the block.
6. Approve audit fields and retention requirements before schema/API implementation.
7. Prepare a focused schema proposal and migration compatibility review only after those decisions; no implementation is authorized by this report.

**Final classification:** Existing brand selection is compatible; seller brand suggestion and approval/rejection lifecycle are missing. FR-SEL-009 **PARTIAL**.

## 11. Follow-up route and source revision verification — 22 December 2026

The current `main` controller at blob SHA `94509cd6708fc1c0942af79a25cb52ef2df948fe` declares `@Controller('admin')` and `@Post('brands')`. The global prefix is configured in `apps/api/src/configure-app.ts` (blob SHA `86e360478dfa65ebfb1a70e496ff4b81fee032d9`), yielding the client-facing `/api/v1/admin/brands` path. The previously stated `/admin/catalogue/brands` path was incorrect for this controller and is superseded above. The current `main` Prisma schema blob SHA is `1981ba5dbfe7d81cc72faaaee05acbd275400eeb`; the older schema SHA in the initial review has been replaced.

This verification is against the current remote `main` source snapshot, not a local checkout. It does not claim that every other branch or controller lacks a similarly named route. Seller brand suggestion lifecycle remains unimplemented in the reviewed source; FR-SEL-009 remains PARTIAL.
