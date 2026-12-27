import { apiRequest, tokenStore } from './api-client';

const GUEST_CART_KEY = 'smartmart_guest_cart_v1';

export interface GuestCartItem {
  listingId: string;
  branchId: string;
  productId: string;
  productName: string;
  productNameBn: string | null;
  shopName: string;
  title: string;
  unitPrice: number;
  quantity: number;
}

export interface AddCartOffer {
  listingId: string;
  branchId: string;
  productId: string;
  productName: string;
  productNameBn: string | null;
  shopName: string;
  title: string;
  unitPrice: number;
}

function isGuestCartItem(value: unknown): value is GuestCartItem {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return typeof item.listingId === 'string' &&
    typeof item.branchId === 'string' &&
    typeof item.productId === 'string' &&
    typeof item.productName === 'string' &&
    (typeof item.productNameBn === 'string' || item.productNameBn === null) &&
    typeof item.shopName === 'string' &&
    typeof item.title === 'string' &&
    typeof item.unitPrice === 'number' &&
    Number.isFinite(item.unitPrice) &&
    item.unitPrice >= 0 &&
    typeof item.quantity === 'number' &&
    Number.isFinite(item.quantity) &&
    item.quantity > 0;
}

export function readGuestCart(): GuestCartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(GUEST_CART_KEY);
    const value: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(value)) return [];
    return value.filter(isGuestCartItem).slice(0, 100);
  } catch {
    return [];
  }
}

function writeGuestCart(items: GuestCartItem[]) {
  if (typeof window === 'undefined') return;
  try {
    if (items.length === 0) window.localStorage.removeItem(GUEST_CART_KEY);
    else window.localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items.slice(0, 100)));
  } catch {
    throw new Error('Browser storage is unavailable. Sign in to use your saved cart.');
  }
}

export function addOfferToGuestCart(offer: AddCartOffer, quantity = 1) {
  const items = readGuestCart();
  const existing = items.find((item) => item.listingId === offer.listingId && item.branchId === offer.branchId);
  if (existing) existing.quantity = Math.min(100000, existing.quantity + quantity);
  else items.push({ ...offer, quantity });
  writeGuestCart(items);
}

export async function addOfferToCart(offer: AddCartOffer, quantity = 1) {
  if (!tokenStore.get()) {
    addOfferToGuestCart(offer, quantity);
    return { guest: true };
  }
  await apiRequest('/me/cart/items', {
    method: 'POST',
    body: {
      listingId: offer.listingId,
      branchId: offer.branchId,
      quantity,
      expectedUnitPrice: offer.unitPrice,
    },
  });
  return { guest: false };
}

export async function mergeGuestCartToAccount() {
  if (!tokenStore.get()) return { mergedCount: 0, failedItems: readGuestCart() };
  const pending = readGuestCart();
  const failed: GuestCartItem[] = [];
  let mergedCount = 0;

  for (const item of pending) {
    try {
      await apiRequest('/me/cart/items', {
        method: 'POST',
        body: {
          listingId: item.listingId,
          branchId: item.branchId,
          quantity: item.quantity,
          expectedUnitPrice: item.unitPrice,
        },
      });
      mergedCount += 1;
    } catch {
      // Keep unavailable or conflicting entries locally so the customer can review them.
      failed.push(item);
    }
  }

  writeGuestCart(failed);
  return { mergedCount, failedItems: failed };
}

export interface CartItemView {
  id: string;
  listingId: string;
  branchId: string;
  quantity: number;
  unitPrice: number | null;
  acceptedUnitPrice: number;
  currentAvailable: number;
  acceptedAvailable: number;
  lineSubtotal: number | null;
  priceChanged: boolean;
  stockChanged: boolean;
  requiresAcknowledgement: boolean;
  quantityExceedsStock: boolean;
  unavailable: boolean;
  eligibleForCheckout: boolean;
  title: string;
  productName: { nameEn: string; nameBn: string | null };
  shop: { id: string; name: string };
  branch: { id: string; name: string; area: string; district: string; deliveryAvailable: boolean };
  image: { id: string; altText: string; url: string } | null;
}

/** Mirrors the Prisma `DeliveryMethod` enum returned by `GET /me/cart`. */
export type DeliveryMethodCode = 'HOME_DELIVERY' | 'PICKUP' | 'LOCAL_DELIVERY' | 'COURIER';

/**
 * Server-calculated delivery quote for one shop/branch group (`CartService.getCart`).
 * The server is the only authority: the browser never computes or alters these values.
 * `null` means "not available", never zero.
 */
export interface DeliveryQuoteView {
  /** Saved address the server used (explicit `addressId`, else the default/latest saved address). */
  addressId: string | null;
  selectedMethod: DeliveryMethodCode | null;
  availableMethods: DeliveryMethodCode[];
  zoneMatched: boolean;
  freeDeliveryThreshold: number | null;
  estimatedMinMinutes: number | null;
  estimatedMaxMinutes: number | null;
  deliveryCharge: number | null;
  total: number | null;
}

export interface CartGroupView {
  shop: { id: string; name: string };
  shopId: string;
  shopName: string;
  branchId: string;
  branchName: string;
  items: CartItemView[];
  subtotal: number;
  /** True when at least one method (including pickup) is available for this group. */
  deliveryAvailable: boolean;
  deliveryQuote: DeliveryQuoteView;
  deliveryCharge: number | null;
  total: number | null;
}

export interface CartView {
  groups: CartGroupView[];
  itemCount: number;
  subtotal: number;
  /** `null` unless every group has a priced delivery method. */
  deliveryCharge: number | null;
  total: number | null;
}

/** Saved delivery address as returned by `GET /me/addresses`. */
export interface SavedAddress {
  id: string;
  label: string | null;
  recipient: string;
  phone: string;
  district: string;
  area: string;
  line: string;
  lat: number | null;
  lng: number | null;
  isDefault: boolean;
}
