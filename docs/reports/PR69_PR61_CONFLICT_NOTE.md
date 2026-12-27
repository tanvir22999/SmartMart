# PR #69 vs PR #61: conflict-resolution note

Owner decision (2026-12-24): PR #69 must resolve its `CustomerProfile.tsx` conflicts with PR #61 before merge. This note changes neither PR.

## Evidence
- #61 (`fix/customer-phone-ui`, head `8fef00d`) is based on `6b2a893`, which is far behind main. Its diff is 18 files (+586/-66). A trial merge into #69's head (`bcff833`, throwaway worktree, aborted) conflicted in: `.gitignore`, `apps/api/src/cart/cart.service.ts` and `.spec.ts`, `apps/api/src/seller/inventory.service.ts`, `apps/api/src/storage/local-disk.storage.spec.ts`, `apps/web/src/components/customer/CustomerProfile.tsx`, `apps/web/src/lib/api-client.ts`. Most of these come from #61's stale base, not from #69.
- `CustomerProfile.tsx` conflict hunks: file-start BOM (added by #61); `contactSubmitting` state guard (#61) vs ref `contactInFlight` + `contactBusy` (#69) in the state declarations, both submit handlers and their `finally` blocks, and both buttons. #61 lacks the "Sending..." label and the phone input `pattern`.
- `773f8e0` (proxy to `/:path*`) and `eb9cb51` (API_BASE) are not phone-UI changes; the phone-UI change is `e604fbd`.

## Recommended resolution (for the #61 owner/Owner to approve)
1. Rebase or recreate #61 on current main so the unrelated conflicts (cart, inventory, storage spec, `.gitignore`, `api-client.ts`) disappear; main already contains equivalent api-client fallback and listings fixes.
2. For `CustomerProfile.tsx`, keep #69's version (superset): ref-based in-flight guard, `contactBusy` labels, phone `pattern`; drop #61's `contactSubmitting` state and the BOM.
3. Drop `e604fbd` from #61 (superseded by #69) or reduce it to its unrelated lint edits.
4. `773f8e0` (proxy `/:path*`) conflicts with main's `/api/v1/:path*` rewrite and the Owner decision to keep the current proxy layout (cookie path `/`); do not merge it.
5. Merge order: #69 first, then rebased #61 with only what remains.
