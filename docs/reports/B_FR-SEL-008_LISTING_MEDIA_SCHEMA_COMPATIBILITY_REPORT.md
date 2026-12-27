# Workstream B — FR-SEL-008 Listing Media Schema Compatibility Report

**Repository:** `tanvir22999/SmartMart`  
**Review target:** `main`  
**Review date:** 21 December 2026  
**Scope:** Read-only Prisma/schema/API/migration and available live-schema compatibility review  
**Requirement status:** **PARTIAL — thumbnail/derivative persistence gap**

## 1. Executive result

The existing design is a workable foundation for seller listing media. `ListingMedia` links a listing to one `StoredFile` for images, or stores an approved HTTPS video link. Seller ownership is checked in the API; upload content is inspected by bytes, image metadata is stripped, and unattached expired files are cleaned up.

The key SRS gap is explicit: **generated thumbnail/derivative sizes are not implemented or persisted** in the reviewed schema and upload path. The SRS says the system validates uploads and creates sizes, and its acceptance criteria require thumbnails. The repository tracker also marks FR-SEL-008 PARTIAL for this reason.

## 2. Sources reviewed

At `main`:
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
- `docs/SRS_IMPLEMENTATION_STATUS.md`

Key source revisions observed:
- `prisma/schema.prisma`: `1981ba5dbfe7d81cc72faaaee05acbd275400eeb` (current `main` verification, 22 December 2026; this replaces the older 21 December observation)
- Listing media migration: `1c52d3e94616cb5faaada1345a0e375ee42651eb`
- `listings.service.ts`: `fe123e69b202180457bd6845fce40f5a3582554c`
- `uploads.service.ts`: `4b162aae337269348f9094b13a013a1e5313043d`

## 3. SRS mapping

SRS v1.0, §2.2, page 30, FR-SEL-008 (Must Have, Phase 1):
- several product images and optional video link/short clip with alternative text;
- upload URL, upload, validation and size generation;
- reorder and set cover;
- up to 8 images, 5 MB each (video 30 MB is labelled proposed);
- invalid type/oversize rejection;
- thumbnails generated;
- non-image content with image extension rejected.

Related non-functional mapping:
- NFR-IMG-02 and NFR-SCAL-05: scalable image storage/mobile-ready APIs;
- NFR-SEC-04 and NFR-PRV-01: secure uploads/privacy;
- NFR-BCK-01: backup/recovery.

## 4. Verified schema facts

`StoredFile`:
- UUID primary key; `ownerUserId` FK to `User` with cascade;
- unique `objectKey`, `mime`, `sizeBytes`, `FileStatus` (`PENDING`, `UPLOADING`, `UPLOADED`, `EXPIRED`), nullable `expiresAt`, `createdAt`;
- indexes `(ownerUserId,status)` and `(status,expiresAt)`;
- one-to-one optional relations to `VerificationDocument`, `User.avatarFile`, and `ListingMedia`.

`ListingMedia`:
- UUID primary key; mandatory `listingId`; nullable unique `fileId`;
- `type` (`IMAGE`, `VIDEO_LINK`), mandatory `altText`, nullable `videoUrl`, `sortOrder`, `isCover`, `createdAt`;
- listing FK cascades on listing deletion; file FK uses `ON DELETE RESTRICT`;
- index `(listingId,sortOrder)`;
- partial unique index permits one image cover per listing;
- partial unique index permits one video link per listing;
- unique `fileId` prevents one StoredFile from being attached more than once;
- check constraints enforce image/file vs video/url shape, nonnegative sort order, HTTPS video URL and non-cover video link.

No thumbnail/derivative model, variant key, dimensions, width/height, generated-object key, processing state, checksum or derivative manifest was found in the reviewed Prisma model or migration.

## 5. Verified API and lifecycle behavior

### Upload and validation
- `POST /uploads` and `PUT /uploads/:id/content` require `AuthGuard`.
- Upload creation is per-user serialized with a `User` row lock and a cap of 20 unfinished uploads.
- Upload TTL is 24 hours.
- Raw content is checked by detected MIME, not just filename/extension; maximum upload is 5 MB.
- JPEG/PNG/WebP image metadata is stripped server-side; malformed image structures are rejected.
- Upload transitions `PENDING` → `UPLOADING` → `UPLOADED`.
- An image is attachable only if it belongs to the current user, is uploaded, has supported MIME, is at most 5 MB, is unexpired and is not already attached to a document/avatar/listing media record.

### Seller ownership
- Seller endpoints require authentication and BUSINESS role.
- Listing media mutation queries join Listing to Shop and constrain `Shop.sellerId = userId`.
- Listing row is locked before image attach/reorder/video-link mutation.
- Cross-seller listing access is returned as not found.
- Reorder requires every image ID for that listing exactly once; the cover must belong to that listing.
- The first image becomes cover by default; database partial unique index protects one cover.
- AuditLog entries are created for media add, reorder, alt-text update and removal.

### Public visibility
Public listing media is served only when:
- media is IMAGE and StoredFile status is UPLOADED;
- listing is ACTIVE and not deleted;
- shop is ACTIVE and seller APPROVED;
- product is ACTIVE and category active/non-restricted.
The public endpoint selects only MIME/object key and returns image bytes with `nosniff` and a short public cache policy.

### Cleanup and orphan handling
- Hourly cleanup marks expired unattached PENDING/UPLOADING/UPLOADED rows EXPIRED.
- It deletes storage objects and then deletes rows only when still unattached.
- Failed object deletion leaves EXPIRED rows for later retry.
- Removing listing media deletes the association and gives the StoredFile a new 24-hour expiry, allowing cleanup to remove the object later.
- Listing deletion cascades ListingMedia rows, but `StoredFile` is restricted from cascading deletion; detached file cleanup depends on the cleanup job and expiry handling.

## 6. Compatibility and gaps

| Area | Evidence-based result |
|---|---|
| ListingMedia ↔ Listing | Compatible; FK cascade and ordered index |
| ListingMedia ↔ StoredFile | Compatible; unique nullable file FK, `RESTRICT` delete |
| One upload reused across attachments | Prevented by unique fileId and API checks |
| Eight-image limit | Enforced in seller service; not a DB check |
| One cover | DB partial unique index |
| One video link | DB partial unique index |
| Image content validation | Byte-based MIME detection and metadata stripping |
| Thumbnail/derivative generation | **Missing** |
| Derivative persistence / manifest | **Missing** |
| Media processing retry/idempotency | No derivative job/state found |
| Storage durability/backups | Provider deployment, object-storage lifecycle and backup evidence not verified |
| Orphan reconciliation | App cleanup exists; no separate periodic object-store inventory/reconciliation evidence reviewed |
| RLS/grants for ListingMedia/StoredFile | Migration/live target evidence incomplete; see below |

## 7. RLS and effective access requirements

The historical `20261218113000_public_schema_rls_lockdown` migration enables RLS on the then-existing identity/business tables and revokes direct `anon`/`authenticated` table and sequence privileges. It does **not** list later `StoredFile`, `Listing`, or `ListingMedia` tables.

The ListingMedia migration itself creates the table, indexes and FKs but does not enable RLS or revoke client grants. No later matching RLS migration was found in the reviewed main migration set. This is a **migration-level protection gap to resolve before any client-facing direct database access is allowed**. It does not prove current production exposure.

Earlier live Supabase table inventory showed only the early nine public tables, with RLS enabled; `StoredFile`, `Listing`, `ListingMedia`, `Brand`, `Product`, `Attribute` and `AuditLog` were absent from that live inventory. A read-only catalog query for those target relations returned no rows. This means the inspected live project cannot verify their effective owner/grants/RLS and appears behind the reviewed main schema. Do not run migrations or infer production state from the repository.

The intended application access path is NestJS/Prisma. For an API-only boundary, the API runtime needs narrowly scoped privileges for `StoredFile`, `ListingMedia`, `Listing`, `Shop`, `SellerProfile`, `User`, and `AuditLog` as required by the implemented queries. If the runtime role is subject to RLS, explicit policies or a reviewed trusted backend bypass design are required. No public/anon/authenticated policy should be invented. A table-owner or BYPASSRLS runtime role is not least privilege.

## 8. Unverified assumptions

- Actual production storage provider, durability, encryption, backup and lifecycle configuration.
- Actual live Listing/StoredFile/ListingMedia schema, ownership, RLS, policies and effective grants.
- Whether a later migration or deployment-only control not present in the reviewed main tree changes RLS.
- Whether upload cleanup is reliably scheduled across multiple API instances and whether overlapping cleanup is safe under production storage latency.
- Whether storage objects can be enumerated and reconciled against database rows.
- Exact thumbnail dimensions/format/quality and retention policy; SRS does not specify them.

## 9. Recommendations and Owner decisions

1. Keep FR-SEL-008 PARTIAL until generated thumbnail/derivative requirements are implemented and verified.
2. Owner/SRS decision required for derivative sizes, formats, quality, naming/versioning, original retention and regeneration policy.
3. Prepare a separate derivative persistence design (metadata/variant table or stable deterministic object-key convention) with retryable/idempotent processing; do not implement under this read-only authorization.
4. Add explicit RLS/grant review for every later-created table and verify effective production role access before enabling any direct client data access.
5. Add operational orphan reconciliation and storage backup/recovery evidence.
6. Test cleanup races, failed object deletes, crash-after-object-put, attachment/detachment and listing deletion on a disposable database/storage fixture.

## 10. Test evidence and limitations

Reviewed `apps/api/src/seller/listings-media.spec.ts`, which covers owned upload attachment, ninth-image rejection, cross-account/already-attached rejection, complete reorder, cross-listing media rejection, YouTube/Vimeo HTTPS validation and cross-seller denial.

Repository tracker `docs/SRS_IMPLEMENTATION_STATUS.md` records PR #28 CI run `50290165121` and PR #29 CI run `50293977169` as passed. This review did not rerun tests. Those historical CI results are not proof of production storage, current live RLS, or generated thumbnails.

**Final classification:** Schema/API foundation compatible; FR-SEL-008 **PARTIAL** due missing thumbnail/derivative generation and persistence evidence.

## 11. Follow-up source revision verification — 22 December 2026

The earlier schema blob SHA above has been refreshed against the current `main` branch at `850eb834d68f82e5312d61d8fc522a17ad2c2bfa`. The Listing Media migration remains at blob SHA `1c52d3e94616cb5faaada1345a0e375ee42651eb`; `listings.service.ts` remains `fe123e69b202180457bd6845fce40f5a3582554c`. This is a source-revision refresh only; no migration, schema, storage, RLS or runtime change is authorized or implied. The FR-SEL-008 PARTIAL conclusion remains unchanged.
