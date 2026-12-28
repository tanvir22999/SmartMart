import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addOfferToGuestCart, readGuestCart, type AddCartOffer } from '../../lib/cart';
import { ShoppingCart } from '../customer/ShoppingCart';
import { LocaleProvider } from '../i18n/LocaleProvider';
import { tokenStore } from '../../lib/api-client';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));

describe('guest cart storage (FR-CUS-033)', () => {
  const offer: AddCartOffer = {
    listingId: 'listing-1',
    branchId: 'branch-1',
    productId: 'product-1',
    productName: 'Rice',
    productNameBn: 'চাল',
    shopName: 'Daily Needs',
    title: 'Miniket Rice',
    unitPrice: 90,
  };

  beforeEach(() => {
    vi.stubGlobal('localStorage', window.localStorage);
    window.localStorage.clear();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    tokenStore.set(null);
  });

  it('stores guest cart entries by listing and branch and combines repeated additions', () => {
    addOfferToGuestCart(offer, 1);
    addOfferToGuestCart(offer, 2);
    expect(readGuestCart()).toMatchObject([{
      listingId: 'listing-1',
      branchId: 'branch-1',
      quantity: 3,
      unitPrice: 90,
    }]);
  });

  it('ignores malformed data in browser storage', () => {
    window.localStorage.setItem('smartmart_guest_cart_v1', JSON.stringify([{ listingId: 'bad' }]));
    expect(readGuestCart()).toEqual([]);
  });
});

describe('shopping cart screen (FR-CUS-033)', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    tokenStore.set('cart-test-access-token');
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({
      groups: [],
      itemCount: 0,
      subtotal: 0,
      deliveryCharge: null,
      total: null,
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    tokenStore.set(null);
  });

  it('shows the empty state and keeps checkout disabled until delivery charges are configured', async () => {
    render(<LocaleProvider initialLocale="en"><ShoppingCart /></LocaleProvider>);

    expect(await screen.findByRole('heading', { name: 'Your shopping cart' })).toBeTruthy();
    expect(screen.getByText('Your cart is empty')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Checkout not available yet' }) as HTMLButtonElement).disabled).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('refetches the server cart only after guest cart items are merged', async () => {
    window.localStorage.setItem('smartmart_guest_cart_v1', JSON.stringify([{
      listingId: 'listing-1',
      branchId: 'branch-1',
      productId: 'product-1',
      productName: 'Rice',
      productNameBn: 'চাল',
      shopName: 'Daily Needs',
      title: 'Miniket Rice',
      unitPrice: 90,
      quantity: 1,
    }]));

    render(<LocaleProvider initialLocale="en"><ShoppingCart /></LocaleProvider>);

    expect(await screen.findByRole('heading', { name: 'Your shopping cart' })).toBeTruthy();
    const cartGetCalls = fetchMock.mock.calls.filter(([input, init]) =>
      String(input).endsWith('/me/cart') && (init?.method ?? 'GET') === 'GET');
    expect(cartGetCalls).toHaveLength(2);
    window.localStorage.clear();
  });
});


/** Item keys follow the view built by CartService.getCart in apps/api. */
describe('signed-in cart with items (FR-CUS-033)', () => {
  const fetchMock = vi.fn<typeof fetch>();
  const item = {
    id: 'ci-1', listingId: 'listing-1', inventoryId: 'inv-1', title: 'Miniket Rice 5kg',
    productNameEn: 'Miniket Rice', productNameBn: 'মিনিকেট চাল',
    quantity: 5, acceptedUnitPrice: 90, unitPrice: 90, currentUnitPrice: 90,
    acceptedAvailable: 10, liveAvailable: 3, lineSubtotal: 450,
    priceChanged: false, stockChanged: true, unavailable: false, quantityExceedsStock: true,
    requiresAcknowledgement: true, eligibleForCheckout: false,
    branch: { id: 'b1', name: 'Main', area: 'Uttara', district: 'Dhaka', deliveryAvailable: true },
    image: null,
  };
  const cart = (over: Record<string, unknown> = {}) => ({
    groups: [{
      shop: { id: 's1', name: 'Daily Needs' }, shopId: 's1', shopName: 'Daily Needs', branchId: 'b1', branchName: 'Main',
      items: [{ ...item, ...over }], subtotal: 450, deliveryAvailable: false,
      // CartService.getCart always attaches a quote; no saved address means it is unpriced.
      deliveryQuote: { addressId: null, selectedMethod: null, availableMethods: [], zoneMatched: false, freeDeliveryThreshold: null, estimatedMinMinutes: null, estimatedMaxMinutes: null, deliveryCharge: null, total: null },
      deliveryCharge: null, total: null,
    }],
    itemCount: 1, subtotal: 450, deliveryCharge: null, total: null,
  });
  const serve = (over?: Record<string, unknown>) =>
    fetchMock.mockImplementation(async () => new Response(JSON.stringify(cart(over)), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  const open = (locale: 'en' | 'bn') => render(<LocaleProvider initialLocale={locale}><ShoppingCart /></LocaleProvider>);

  beforeEach(() => {
    window.localStorage.clear();
    tokenStore.set('cart-test-access-token');
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    tokenStore.set(null);
  });

  it.each([
    ['en', {}, 'Miniket Rice'],
    ['bn', {}, 'মিনিকেট চাল'],
    ['bn', { productNameBn: null }, 'Miniket Rice 5kg'],
  ] as const)('renders the product name in %s from the API fields %o', async (locale, over, expected) => {
    serve(over);
    open(locale);
    expect(await screen.findByRole('heading', { level: 3, name: expected })).toBeTruthy();
  });

  it('shows live availability and reduces the quantity to it', async () => {
    serve();
    open('en');
    expect((await screen.findByText(/Stock changed. Available now:/)).textContent).toBe('Stock changed. Available now: 3');
    fireEvent.click(screen.getByRole('button', { name: 'Reduce to available stock and acknowledge' }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PATCH')).toBe(true));
    const [url, init] = fetchMock.mock.calls.find(([, options]) => options?.method === 'PATCH')!;
    expect(String(url)).toContain('/me/cart/items/ci-1');
    expect(JSON.parse(String(init?.body))).toEqual({ quantity: 3, acknowledgeChanges: true });
  });
});
