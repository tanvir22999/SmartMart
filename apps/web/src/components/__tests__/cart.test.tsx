import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addOfferToGuestCart, readGuestCart, type AddCartOffer } from '../../lib/cart';
import { ShoppingCart } from '../customer/ShoppingCart';
import { LocaleProvider } from '../i18n/LocaleProvider';
import { tokenStore } from '../../lib/api-client';
import { render, screen } from '@testing-library/react';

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
