# Agent 2 — Customer UI audit

Review date: 18 December 2026 (Asia/Dhaka)
Repository: tanvir22999/SmartMart
Baseline: 6b2a89336dd7c3a8b0057329bb446dab5df03cc2
Branch: feature/customer-marketplace-experience

This is a customer-frontend audit only. It does not change docs/SRS_IMPLEMENTATION_STATUS.md and does not claim backend acceptance that has not been verified.

## Git and ownership findings

- The supplied baseline is the current main HEAD at audit time.
- PRs #22–#34 contain merged work; the latest merged PR is #34.
- PR #35 is an open draft with customer checkout/order UI plus API/order backend and cart changes. Its files include apps/web/src/components/customer/CheckoutPage.tsx, CustomerOrders.tsx, /checkout and /account/orders routes, and changes to ShoppingCart.tsx and cart.ts. Agent 2 must not recreate, overwrite, or edit those paths.
- PR #36 is also open and adds checkout/order schema and a migration. It is outside Agent 2 scope. Do not edit prisma/schema.prisma, migrations, apps/api/src/orders/**, or backend cart/reservation code.
- PR #31 is an open draft Admin MFA PR and is outside Agent 2 scope.
- Existing shared header/primitives/locale architecture is owned/shared; do not modify global components without a documented integration requirement and coordination.

## Existing customer routes and reusable components

| Route | Existing page/component | Reuse / gap |
|---|---|---|
| / | apps/web/src/app/page.tsx | Existing search-first page, but local locale state and hard-coded example shop cards need audit; do not invent catalogue data. |
| /search | apps/web/src/app/search/page.tsx + catalogue/SearchPage.tsx | Reuse URL-backed filters, categories/brands, live search API, location and image-preview state. |
| /products/[id] | apps/web/src/app/products/[id]/page.tsx + catalogue/ProductPage.tsx | Reuse product/offer API, media normalization, best-option labels and add-to-cart integration. |
| /compare | apps/web/src/app/compare/page.tsx + catalogue/ComparePage.tsx | Reuse 2–4 listing comparison API and current table. |
| /shops/nearby | apps/web/src/app/shops/nearby/page.tsx + catalogue/NearbyShopsPage.tsx | Reuse geolocation, nearby branch API, list/map and multi-pin map. |
| /shops/[slug] | apps/web/src/app/shops/[slug]/page.tsx + catalogue/PublicShopPage.tsx | Reuse public shop and hours page. |
| /cart | apps/web/src/app/cart/page.tsx + customer/ShoppingCart.tsx | Existing cart is PR #33 merged; do not modify. |
| /account | apps/web/src/app/account/page.tsx | Reuse customer account shell. |
| /account/profile | apps/web/src/app/account/profile/page.tsx + customer/CustomerProfile.tsx | Reuse. |
| /account/addresses | apps/web/src/app/account/addresses/page.tsx + customer/CustomerAddresses.tsx | Reuse. |
| /account/security | apps/web/src/app/account/security/page.tsx | Reuse. |
| /checkout, /account/orders, /account/orders/[id] | PR #35 draft only at audit time | Do not recreate or edit; integrate only after its route/API contracts are available on shared base. |

Shared files to reuse: components/catalogue/CatalogueShell.tsx, common/SiteHeader.tsx, i18n/LocaleProvider.tsx, ui/primitives.tsx, lib/api-client.ts, lib/catalogue.ts, lib/cart.ts (read-only), messages/en.json and messages/bn.json. Do not create another locale provider or cart store.

## Requirement audit

Status definitions follow docs/SRS_IMPLEMENTATION_STATUS.md: VERIFIED requires merged code and passing relevant tests; PARTIAL means one or more acceptance criteria or evidence is missing; NOT IMPLEMENTED means no usable end-to-end UI journey exists; BLOCKED means a customer UI depends on a missing backend/API/provider contract.

| FR | SRS acceptance criteria / customer outcome | Status on baseline | Evidence / gap |
|---|---|---|---|
| FR-CUS-008 | Search marketplace by product name, category, subcategory, brand and description. | PARTIAL | SearchPage and /search call /search/products, categories and brands; pagination and URL filters exist. Full spelling suggestions/notify-me and SRS accuracy evidence absent. |
| FR-CUS-009 | Bangla and English search; equivalent functional search experience. | PARTIAL | Search normalization/synonym support and Accept-Language exist; 100-pair bilingual benchmark not measured; homepage locale is local state and does not use the shared provider. |
| FR-CUS-010 | Filter/sort by price, distance, quality/condition, availability and ratings. | PARTIAL | URL-backed category/brand/price/condition/stock/distance filters and price/distance/relevance sorting exist. Rating/review and delivery filters lack trusted data/contracts. |
| FR-CUS-011 | AI assistant returns product cards and explanation; every price/stock/rating must come from tool/API records. | BLOCKED / PHASE 4 | No AI assistant UI/service contract in customer web tree. Only implement if Agent 1/AI owner exposes trusted tool-backed contract; otherwise route to ordinary search. |
| FR-CUS-012 | Product description/specifications/media/condition/warranty/returns/delivery/offers; missing warranty shown as Not stated; lazy images with alt text. | PARTIAL | ProductPage and ProductDetail/Offer API provide descriptions, attributes, media and offer data. Full gallery/variant selection, seller specification completeness and warranty/returns/delivery display need exact API fields and UI verification. |
| FR-CUS-013 | Side-by-side equivalent listing comparison (up to 4), with all specified fields or Not stated; different products clearly marked. | PARTIAL | ComparePage calls /compare, validates 2–4, marks different products and displays a subset of rows. Missing image/specification/location/discount/delivery/rating completeness and editable columns. |
| FR-CUS-014 | Identify cheapest, nearest, best-rated, lowest total and fastest delivery; total = price + delivery. | PARTIAL | Offer labels and API ranking exist. Best-rated/fastest/lowest-total cannot be honestly displayed without verified review/delivery/ETA fields; no fabricated labels. |
| FR-CUS-015 | Discover by current or manually selected location. | PARTIAL | Browser geolocation and URL latitude/longitude exist. No complete named district/area/map-point selection or saved preferred location journey. |
| FR-CUS-016 | Nearby shops on interactive map/list with distance/address/contact, radius and selected-area filtering, directions. | PARTIAL | NearbyShopsPage and NearbyShopsMap plus nearby API and multi-pin markers are merged/tested. Manual selected-area filtering and production map tile configuration/staging verification remain. |
| FR-CUS-017 | Public shop profile, logo/photos/address/contact/hours/open state/rating/products/directions; Dhaka-time boundary and overnight accuracy. | PARTIAL | PublicShopPage and ShopHoursPage plus PR #22/#32 CI evidence cover profile/hours/directions and boundary behavior. Rating display remains unavailable until real review data exists; do not invent one. |
| FR-CUS-018 | In-stock shops ranked by price + ৳10/km; optional max distance/price; only in-stock results; explain ranking; preorder/alert fallback when none nearby. | PARTIAL | ProductPage offers sort/ranking and max price/distance API parameters. Need verified ranking explanation, no-stock preorder/notify UX and contract support. |
| FR-CUS-019 | Persist product/shop favorites; no duplicates; unavailable favorites retained; current listing prices; selecting item shows selling shops/prices. | NOT IMPLEMENTED | No favorites route/component/client API found in customer web tree; requires backend endpoint contract. |
| FR-CUS-020 | Create/rename/delete multiple lists, move products; default list protected; max 20; product may appear once per list. | NOT IMPLEMENTED | No lists UI or endpoint found. Requires backend contract. |
| FR-CUS-021 | Opt-in alerts for restock/price drop/favorite shop offers; digest/opt-out; one alert per product/day; price-drop notification within 15 minutes. | NOT IMPLEMENTED / BLOCKED | NotificationsPanel exists but no favorites-alert preferences or event-backed contract found. Do not simulate alerts. |
| FR-CUS-022 | Show approved business verification, condition, warranty, returns, approved authenticity evidence; absent evidence says Not verified; badges only for approved status. | PARTIAL | ProductPage shows condition/warranty/return fields on offer where present; customer-facing verification/authenticity status and explanatory badge contract/UI are missing. |
| FR-CUS-023 | Only delivered/picked-up purchaser may submit one review per order item; 1–5 stars, text, up to 5 pictures, seller feedback; edit within 30 days. | NOT IMPLEMENTED / BLOCKED | No review form/API in customer web tree; order item API/contract is in progress in PR #35. Must not fake verified-purchase state. |
| FR-CUS-024 | Public product/shop reviews, sort newest/rating, filter stars/photos, seller replies; average/count equal visible reviews; empty state says No reviews yet. | NOT IMPLEMENTED / BLOCKED | No review display/API found. |
| FR-CUS-025 | Signed-in user reports product/seller/review with reason, description and evidence; duplicate report joins case; reference and status visible; identity hidden from reported party. | NOT IMPLEMENTED / BLOCKED | No customer report UI/API found. Admin moderation case contract required. |
| FR-CUS-026 | Per-branch In Stock/Low Stock/Out of Stock/Pre-Order/Made to Order/Temporarily Unavailable; temporary unavailable overrides stock; update within 5s. | PARTIAL | Current catalogue Offer exposes boolean inStock only. Full precedence/status labels and live refresh contract are absent. |
| FR-CUS-027 | Preorder quantity/terms/expected date/minimum/advance; below-minimum rejected; seller response and preparation tracking. | NOT IMPLEMENTED / BLOCKED | No customer preorder journey or API found; seller pre-order capability is incomplete. |
| FR-CUS-028 | Signed-in notify-me for out-of-stock item; one notification on restock; cancel; alert expires after 90 days. | NOT IMPLEMENTED / BLOCKED | No notify-me subscription UI/API found. |
| FR-CUS-029 | Real-time customer/seller messaging, history, product/shop/order context, delivery p95 <2s online, resend once without duplicates. | NOT IMPLEMENTED / BLOCKED | No customer messaging route/component/API found. |
| FR-CUS-030 | Up to 4 participant-only images per conversation, 5 MB each, short-lived signed URL, retry on upload failure. | NOT IMPLEMENTED / BLOCKED | No chat attachment UI/API found. |
| FR-CUS-031 | Presence, unread counts across devices, read state, notifications; offline after 60s; opt-out presence. | NOT IMPLEMENTED / BLOCKED | No messaging presence/unread contract or UI found. |
| FR-CUS-032 | Block/report conversation; blocked sender cannot deliver messages; system order notices remain; unblock in settings. | NOT IMPLEMENTED / BLOCKED | No chat safety UI/API found. |

## Responsive, accessibility and localization gaps

- Desktop: existing homepage has a custom header; catalogue pages use the shared SiteHeader via CatalogueShell. A consistent header integration across home/customer pages is not yet proven and shared header changes require owner coordination.
- Mobile: existing responsive header/menu foundation and responsive CSS exist; customer bottom navigation, all page-level overflow states, filters, comparison table usability and 360px viewport coverage are not proven.
- Tablet: shared responsive E2E definitions include 768px and 1024px for selected shell checks, not every customer page.
- Bangla/English: search/product/compare pages use useLocale/useTr; homepage maintains a separate local locale state and therefore does not guarantee persistence across routes/reloads. Every customer-visible string and error state requires message-file coverage.
- Accessibility: skip link/focus and responsive foundation tests exist. No full customer journey evidence for keyboard-only operation, screen reader names, dialog focus management, 200% zoom, contrast or all 44x44px targets.
- Offline/network: API client surfaces ApiError; individual pages need explicit offline/retry/empty/unavailable handling. Image matching is only a preview and must not be presented as active AI image search.

## Scope and dependencies

Agent 2 owns customer-facing marketplace UI and customer-specific UI tests. Backend features required for FR-CUS-019–032 are not present in the inspected customer web contracts. These are BLOCKED for UI completion until the backend owner supplies authenticated endpoint schemas and acceptance fixtures. Agent 2 will not change Prisma, migrations, apps/api/src/orders/**, seller/admin modules, shared auth/locale architecture, cart or checkout implementation.

Checkout/order work remains owned by Agent 1. PR #35 is draft and not merged at audit time; its exact routes and UI must be preserved and integrated only after merge/contract review. PR #36 is a separate open checkout schema/migration draft and also remains outside this branch.
