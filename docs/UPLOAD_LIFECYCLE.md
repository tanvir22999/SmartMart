# Private upload lifecycle

This policy applies to private seller-verification documents created through
`POST /api/v1/uploads`.

## Lifecycle and expiry

1. Creating an upload creates a private `StoredFile` row in `PENDING` state.
   The row receives an expiry timestamp exactly 24 hours after creation.
2. The authenticated owner uploads bytes once. The API claims the row as
   `UPLOADING` before writing, then changes it to `UPLOADED`. This prevents
   concurrent PUT requests from replacing the same evidence.
3. A seller submits verification immediately after uploading the required
   documents. In the same database transaction that creates the verification
   submission, the API clears each attached file's expiry timestamp and creates
   its `VerificationDocument` relation.
4. Files attached to a verification submission do not expire automatically.
   They remain private and available for the review/audit lifecycle.
5. Unattached `PENDING` or `UPLOADED` files expire after 24 hours. The cleanup
   process marks them `EXPIRED`, removes their storage objects, and then deletes
   their metadata rows. If storage deletion fails, the expired row is retained
   and retried during the next cleanup cycle.
6. Cleanup runs once when the API starts and every hour thereafter. Upload
   creation also invokes cleanup before enforcing the per-user limit of 20
   unfinished uploads.
7. Admin document links are separate, signed links with a five-minute TTL.
   Their expiry does not delete the underlying verification evidence.

## Client behavior

The seller UI creates each upload, sends its bytes, and submits the verification
documents in one flow. If an upload expires or cannot be used, the API returns
an error and the seller must select and upload the file again. The client must
not treat an upload as permanent until the verification submission succeeds.

## Storage limitation

The current implementation uses private local-disk storage. Production object
storage (for example S3 or R2), as required by the scalability requirement, is
still a deployment/infrastructure task and is not claimed as completed by this
lifecycle policy.
