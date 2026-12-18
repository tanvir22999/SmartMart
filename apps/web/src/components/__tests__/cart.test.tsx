import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addOfferToGuestCart, readGuestCart, type AddCartOffer } from '../../lib/cart';

describe('guest cart storage (FR-CUS-033)', () => {
  const offer: AddCartOffer = {
    listingId: 'listing-1',
    branchId: 'branch-1',
    productId: 'product-1',
    productName: 'Rice',
    shopName: 'Daily Needs',
    title: 'Miniket Rice',
    unitPrice: 90,
  };

  beforeEach(() => {
    vi.stubGlobal('localStorage', window.localStorage);
    window.localStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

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
