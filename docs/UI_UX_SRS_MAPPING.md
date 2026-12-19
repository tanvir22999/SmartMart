# UI/UX foundation SRS mapping

This mapping documents only the UI foundation and shared navigation currently present
on the local `feature/ui-ux-foundation-auth` branch. It does not claim that a complete
SRS screen or journey is implemented or accepted.

Authoritative source: `docs/SmartMart_Software_Requirements_Specification_SRS.pdf`,
version 1.0.

| Changed path | SRS references | Implemented scope | Status and limits |
|---|---|---|---|
| `apps/web/src/app/globals.css` | §11.1 design principles; §11.8 Bangla font, line height, visible focus; NFR-ACC-01, NFR-ACC-02, NFR-LOC-02 | Design tokens, system light/dark color-scheme tokens, Noto Sans Bengali, 1.5 body line height, visible keyboard focus, reduced-motion handling | Partial foundation. WCAG 2.2 AA, contrast, zoom, and rendered Bangla shaping have not been comprehensively tested. Existing screens may still use hard-coded light colors. |
| `apps/web/src/components/ui/primitives.tsx` | §11.1 consistent cards and list states; §11.8 keyboard/focus and form labels; NFR-ACC-01, NFR-ACC-02 | Shared Button, Input, Select, Card, Badge, Feedback, and PageContainer components; all Button sizes have at least 44×44px dimensions | Partial foundation. These primitives are not adopted throughout the frontend; caller-provided targets and all contrast combinations still need review. |
| `apps/web/src/components/common/SiteHeader.tsx` | §§11.1–11.2 navigation; §11.8 language switch and keyboard access; NFR-LOC-01, NFR-COMP-01 | Shared marketplace/seller/auth header variants, bilingual translated labels, search form, mobile menu, mobile sign-in link, focus styles, and skip link | Partial. Header is used by catalogue and seller shells, not the homepage or authentication screens. Locale persistence and the full responsive/browser matrix are unverified. |
| `apps/web/src/components/catalogue/CatalogueShell.tsx` | §§11.1, 11.2, 11.7–11.8 | Shared header integration and loading/empty/error feedback wrapper | Partial. This applies only to pages using this shell; it does not establish application-wide state coverage or screen acceptance. |
| `apps/web/src/components/seller/InventoryManager.tsx` | §11.4 Inventory; FR-SEL-010–014, FR-ADD-004; §§11.1–11.2 navigation | Selects the seller navigation variant in the existing inventory shell | Navigation integration only. Inventory requirements and seller workflow acceptance are not newly implemented or verified here. |
| `apps/web/src/components/seller/ListingsManager.tsx` | §11.4 Products/Add product; FR-SEL-006–009, FR-AI-008; §§11.1–11.2 navigation | Selects the seller navigation variant in the existing listings shell | Navigation integration only. Product/listing requirements and onboarding acceptance are not newly implemented or verified here. |
| `apps/web/src/components/i18n/LocaleProvider.tsx` | §11.8 language choice; NFR-LOC-01 | Existing locale context supplies English/Bangla messages used by the shared header | No change in this task. The context currently stores locale in memory; persistence across reloads is not claimed. |
| `apps/web/messages/en.json`, `apps/web/messages/bn.json` | §11.8 plain language in both languages; NFR-LOC-01 | Added translated shared-header navigation and accessibility labels | Applies to the new shared-header strings only; does not establish that 100% of application strings use translation files. |
| `apps/web/e2e/ui-responsive.spec.ts` | §11.7 responsive design; §11.8 keyboard access; NFR-ACC-01/02, NFR-COMP-01; §13.1 test levels | Intended checks for overflow, skip-link focus, mobile menu, and language toggle at 390, 768, 1024, and 1440px | Test file exists, but browser execution is environment-dependent; it does not cover 360px, 200% zoom, contrast, screen readers, or a browser-version matrix. |
| `apps/web/src/components/admin/ProductReviewQueue.tsx`, `apps/web/src/app/admin/catalogue/page.tsx`, `apps/web/src/lib/admin-catalogue.ts` | SRS §3.4 (new proposals go to admin review); §11.1; FR-ADM-011 area; NFR-ACC-02 | Admin product-proposal review queue (status filter, approve, reject with required reason, 409 refresh, loading/empty/error/success feedback, Bangla/English) using the existing `GET /admin/products` and `POST /admin/products/:id/decision` endpoints; new `admin` header variant | Partial. Category/brand management UI (FR-ADM-010/011), seller management (FR-ADM-006/008) and product moderation of reported products (FR-ADM-012) are not part of this screen. Tested with mocked-API unit and Playwright tests only; not yet exercised against the live API in a browser. |
| `apps/web/src/components/admin/Category*.tsx`, `apps/web/src/lib/category-tree.ts`, `apps/web/src/app/admin/categories/page.tsx`; API `GET /admin/categories` | FR-ADM-010; §11.1; §11.7; NFR-ACC-02 | Admin category tree: add category/subcategory (max depth 3), edit names/flags/sort order, deactivate/reactivate, delete only unused categories (API refuses used ones), usage counts, Bangla/English; shared `Field`/`CheckboxField` primitives | Partial. Reparenting and drag-and-drop reordering are not supported (sort order is numeric); server error messages are English. Tested with unit tests, mocked-API Playwright at 320–1440px, one live-API browser run; no screen-reader, contrast or 200% zoom audit. |

## Requirement-level status

| Requirement | Status |
|---|---|
| §11.1 design principles | Partial: shared design tokens/primitives and feedback states exist; not every screen adopts them. |
| §11.2 navigation structure | Partial: shared header is integrated into catalogue and seller shells; homepage/auth are not integrated, and the complete SRS navigation patterns are not claimed. |
| §11.7 responsive design | Partial: the responsive header has a four-viewport test definition; full screen coverage and required 360px minimum remain unverified. |
| §11.8 language and accessibility | Partial: translated header labels, visible focus, labels, and skip link exist; full keyboard/screen-reader/zoom/contrast and language-persistence acceptance remains unverified. |
| NFR-ACC-01 WCAG 2.2 AA | Unverified; no full automated and manual accessibility audit is claimed. |
| NFR-ACC-02 44×44px targets, contrast, and 200% zoom | Shared Button sizes and header navigation targets are at least 44×44px after this change; other frontend controls, contrast, and 200% zoom remain unverified. |
| NFR-LOC-01 translation-file coverage | Partial: newly added shared-header labels use English/Bangla message files; full interface coverage is not claimed. |
| NFR-LOC-02 Bangla rendering and locale formatting | Partial/unverified: Noto Sans Bengali is configured; visual shaping, digits, and timezone requirements are outside this UI-only mapping. |
| NFR-COMP-01 browser and 360–1920px layout coverage | Unverified beyond the defined responsive-header cases. |

Authentication screens and forms, the homepage, backend/API behavior, database schema,
and business logic are outside this mapping and were not changed.
