# Checkout and Order API Contract (Agent 1)

This contract is the backend source of truth for the checkout UI. All endpoints are served by the existing NestJS API under `/api/v1`; no Next.js business-logic route is introduced.

## Authentication and prerequisites

- `POST /me/orders`, `GET /me/orders`, and `GET /me/orders/:id` require the existing session `AuthGuard` and the `CUSTOMER` role.
- Checkout requires `User.phoneVerifiedAt` to be non-null.
- The cart is resolved only from the authenticated customer. No cart/customer ID is accepted from the client.
- A delivery `addressId` must belong to the authenticated customer and must not be soft-deleted.
- COD is accepted only when every participating branch has `BranchDeliverySettings.cashOnDeliveryEnabled = true`.

## Quote preview

`POST /me/orders` without `confirmGrandTotal` returns a quote and does not create an order or reserve stock.

Request:

```json
{
  "idempotencyKey": "UUID",
  "addressId": "UUID",
  "deliveries": [
    { "shopId": "UUID", "method": "HOME_DELIVERY" }
  ]
}
```

For compatibility with the first PR #35 UI, the API also accepts `{ "branchId": "UUID", "method": "..." }`. New clients should send exactly one choice per shop using `shopId`. If legacy branch choices are supplied for multiple branches of the same shop, they must all select the same method. One seller order is still created per shop.

Successful preview response:

```json
{
  "requiresConfirmation": true,
  "quote": {
    "subtotal": "100.00",
    "deliveryFee": "50.00",
    "grandTotal": "150.00",
    "shops": [
      {
        "shopId": "UUID",
        "method": "HOME_DELIVERY",
        "subtotal": "100.00",
        "deliveryFee": "50.00",
        "total": "150.00",
        "branches": [
          {
            "branchId": "UUID",
            "deliveryFee": "50.00",
            "estimatedMinMinutes": 30,
            "estimatedMaxMinutes": 60
          }
        ]
      }
    ],
    "quoteFingerprint": "64 lowercase hex characters"
  }
}
```

The top-level `branches` array is a temporary response alias for the existing client. New clients should render `shops`.

## Confirm and place order

Send the same `idempotencyKey`, `addressId`, and `deliveries` from preview, plus both server-returned confirmation values:

```json
{
  "idempotencyKey": "same UUID",
  "addressId": "same UUID",
  "deliveries": [{ "shopId": "same UUID", "method": "HOME_DELIVERY" }],
  "confirmGrandTotal": "150.00",
  "quoteFingerprint": "exact fingerprint returned by preview"
}
```

The fingerprint binds the confirmation to the server-calculated cart lines, current prices and availability, selected address, delivery methods, zone, fees, and ETA. The server recalculates all values inside the order transaction. A missing or changed fingerprint/total returns HTTP 409 `ORDER_QUOTE_CHANGED` with the current quote; the UI must show it and ask the customer to confirm again.

## Important errors

| HTTP | Code | Meaning / UI action |
|---|---|---|
| 400 | `PHONE_NOT_VERIFIED` | Ask customer to verify phone. |
| 409 | `CART_ACKNOWLEDGEMENT_REQUIRED` | Refresh cart and require acknowledgement of changed price/stock. |
| 409 | `STOCK_INSUFFICIENT` | Show the affected item and current available quantity. |
| 409 | `PICKUP_ONLY` | Offer only `availableMethods` returned by the API; when supplied this is `["PICKUP"]`. |
| 409 | `COD_NOT_ENABLED` | COD is disabled by one participating branch. |
| 409 | `ORDER_QUOTE_CHANGED` | Display `currentQuote`; require a fresh confirmation. |
| 409 | `IDEMPOTENCY_KEY_REUSED` | The key was already used with a different payload; generate a new key for a new checkout. |
| 404 | — | Address is not owned/active, or order is not owned by the customer. |

## Order history

- `GET /me/orders?page=1&limit=20&status=PLACED&from=ISO&to=ISO` returns customer-scoped pagination; default page size is 20 and maximum is 50.
- `GET /me/orders/:id` is customer-scoped; another customer's order returns 404.
- Responses contain stored product, variant, warranty, return-condition, address, delivery-fee and ETA snapshots. Current listing values are not used to reconstruct historical order lines.
- Customer responses omit seller account IDs, inventory IDs and listing foreign keys.

## Customer cancellation and seller COD

- `POST /me/orders/:orderId/seller-orders/:sellerOrderId/cancel` with `{ "reason": "..." }` cancels an eligible seller order before dispatch and releases all active order reservations in the same transaction. Replays are safe; a cancelled seller order cannot be cancelled twice or release stock twice.
- `GET /seller/orders/cod-summary` returns seller-scoped collected and pending COD order counts and totals.
- `POST /seller/orders/:sellerOrderId/cod-collection` records the full COD amount only after that seller order is `DELIVERED`. Replays are safe. The parent order becomes `PAID` only when every seller order has been collected.

## Seller COD setting

The existing seller delivery-settings update API accepts optional `cashOnDeliveryEnabled: boolean` and returns the persisted value. It defaults to false. Seller UI should expose this opt-in setting; delivery methods and COD payment availability are separate controls.

## Scope

- This release slice creates COD orders as `UNPAID`; it does not claim that cash has been collected.
- No online gateway or successful online payment callback is implemented.
- Order status/fulfilment UI, seller notifications, customer notifications, receipts, and online payments remain separate work.
