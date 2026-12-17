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

## Storage and encryption

The current local-disk adapter encrypts each stored object with AES-256-GCM.
A unique 32-byte key is supplied through `FILE_STORAGE_ENCRYPTION_KEY` (64
hex characters or base64) and must be backed up securely; losing the key makes
stored documents unreadable. Production refuses to start an upload operation
without this key. Development has a fixed non-production fallback only.

Legacy plaintext files are transparently encrypted on their first authorised
read. New files are encrypted before being written to disk.

Production object storage (for example S3 or R2) with managed server-side
encryption and durable backups remains a deployment/infrastructure task under
NFR-SCAL-03; local-disk encryption does not satisfy the production storage
scalability requirement.
