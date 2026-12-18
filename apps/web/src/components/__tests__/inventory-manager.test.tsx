import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { localeStore, tokenStore } from '../../lib/api-client';

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>,
}));

import { InventoryManager } from '../seller/InventoryManager';

const item = {
  id: 'inventory-1',
  listingId: 'listing-1',
  branchId: 'branch-1',
  onHand: 4,
  reserved: 1,
  available: 3,
  lowStockThreshold: 5,
  lowStockAlertActive: true,
  stockStatus: 'LOW_STOCK',
  updatedAt: '2026-12-17T10:00:00.000Z',
  branch: { id: 'branch-1', name: 'Main', area: 'Mirpur', district: 'Dhaka' },
  listing: {
    id: 'listing-1',
    sku: 'SM-001',
    title: 'Miniket Rice 5kg',
    status: 'ACTIVE',
    regularPrice: 500,
    salePrice: null,
    variant: { product: { nameEn: 'Miniket Rice', nameBn: 'মিনিকেট চাল' } },
  },
};

const response = (data: unknown, status = 200) => new Response(
  JSON.stringify(status >= 400 ? data : { data }),
  { status, headers: { 'Content-Type': 'application/json' } },
);

describe('seller inventory workspace', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    tokenStore.set(null);
    localeStore.set('bn');
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (url, init) => {
      const path = String(url);
      if (path.includes('/seller/inventory/adjust')) {
        return response({ inventory: { ...item, onHand: 7, available: 6 }, movementId: 'movement-1', replayed: false });
      }
      if (path.includes('/seller/inventory/write-off')) {
        return response({ inventory: { ...item, onHand: 2, available: 1 }, movementId: 'movement-2', replayed: false });
      }
      if (path.includes('/seller/inventory/offline-sales') && (!init?.method || init.method === 'GET')) {
        return response({ items: [], total: 0, page: 1, pageSize: 20, totals: { recordCount: 0, completedCount: 0, voidedCount: 0, completedAmount: 0, voidedAmount: 0 } });
      }
      if (path.includes('/seller/inventory')) {
        return response({ items: [item], lowStockThreshold: 5, page: 1, pageSize: 20, total: 1 });
      }
      return response({});
    });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('shows branch stock and submits an adjustment with a unique operation ID', async () => {
    render(<InventoryManager />);
    expect(await screen.findByText('Miniket Rice 5kg')).toBeTruthy();
    expect(screen.getAllByText('কম স্টক')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'স্টক পরিবর্তন' }));

    fireEvent.change(screen.getByLabelText('পরিমাণ পরিবর্তন'), { target: { value: '3' } });
    fireEvent.change(screen.getByPlaceholderText('যেমন: সরবরাহকারীর চালান বা স্টক গণনা'), { target: { value: 'নতুন ক্রয়' } });
    fireEvent.click(screen.getByRole('button', { name: 'পরিবর্তন সংরক্ষণ' }));

    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/seller/inventory/adjust'))).toBe(true));
    const call = fetchMock.mock.calls.find(([url]) => String(url).includes('/seller/inventory/adjust'))!;
    const body = JSON.parse(String((call[1] as RequestInit).body));
    expect(body).toMatchObject({
      listingId: 'listing-1',
      branchId: 'branch-1',
      movement: 'PURCHASE',
      quantityDelta: 3,
      reason: 'নতুন ক্রয়',
    });
    expect(body.operationId).toMatch(/^[0-9a-f-]{36}$/i);
  });

  it('saves a seller-configured low-stock threshold', async () => {
    render(<InventoryManager />);
    await screen.findByText('Miniket Rice 5kg');
    fireEvent.change(screen.getByLabelText('কম স্টকের সীমা'), { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: 'সীমা সংরক্ষণ' }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) =>
      String(url).includes('/seller/inventory/inventory-1/threshold') && init?.method === 'PATCH',
    )).toBe(true));
    const call = fetchMock.mock.calls.find(([url, init]) =>
      String(url).includes('/seller/inventory/inventory-1/threshold') && init?.method === 'PATCH',
    )!;
    expect(JSON.parse(String((call[1] as RequestInit).body))).toEqual({ threshold: 12 });
  });

  it('reviews and confirms an offline sale with a stable reference', async () => {
    fetchMock.mockImplementation(async (url, init) => {
      const path = String(url);
      if (path.endsWith('/seller/inventory/offline-sales') && init?.method === 'POST') {
        return response({
          sale: { id: 'sale-1', totalAmount: 300, soldAt: '2026-12-17T10:00:00.000Z', lines: [] },
          replayed: false,
          items: [{ inventoryId: 'inventory-1', onHandAfter: 2, reserved: 1, availableAfter: 1 }],
        }, 201);
      }
      if (path.includes('/seller/inventory/offline-sales') && (!init?.method || init.method === 'GET')) return response({ items: [], total: 0, page: 1, pageSize: 20, totals: { recordCount: 0, completedCount: 0, voidedCount: 0, completedAmount: 0, voidedAmount: 0 } });
      return response({ items: [item], lowStockThreshold: 5, page: 1, pageSize: 20, total: 1 });
    });
    render(<InventoryManager />);
    await screen.findByText('Miniket Rice 5kg');
    fireEvent.click(screen.getByRole('button', { name: 'স্টক পরিবর্তন' }));
    fireEvent.change(screen.getByLabelText('বিক্রিত পরিমাণ'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('প্রতি পণ্যের বিক্রয়মূল্য'), { target: { value: '150' } });
    expect(screen.getByText('৳৩০০')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'দোকানের বিক্রয় নিশ্চিত করুন' }));

    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) =>
      String(url).includes('/seller/inventory/offline-sales') && init?.method === 'POST',
    )).toBe(true));
    const call = fetchMock.mock.calls.find(([url, init]) =>
      String(url).includes('/seller/inventory/offline-sales') && init?.method === 'POST',
    )!;
    const body = JSON.parse(String((call[1] as RequestInit).body));
    expect(body).toMatchObject({
      branchId: 'branch-1',
      items: [{ inventoryId: 'inventory-1', quantity: 2, unitPrice: 150 }],
    });
    expect(body.reference).toMatch(/^[0-9a-f-]{36}$/i);
  });

  it('loads append-only stock movement history', async () => {
    fetchMock.mockImplementation(async (url, init) => {
      const path = String(url);
      if (path.includes('/movements')) {
        return response({
          inventoryId: 'inventory-1',
          items: [{
            id: 'movement-1', type: 'ADJUSTMENT', onHandDelta: 3, reservedDelta: 0,
            onHandBefore: 4, onHandAfter: 7, reason: 'New purchase',
            source: 'SELLER', actorId: 'seller-1', createdAt: '2026-12-17T10:00:00.000Z',
          }],
          page: 1, pageSize: 50, total: 1,
        });
      }
      if (path.includes('/seller/inventory/offline-sales') && (!init?.method || init.method === 'GET')) return response({ items: [], total: 0, page: 1, pageSize: 20, totals: { recordCount: 0, completedCount: 0, voidedCount: 0, completedAmount: 0, voidedAmount: 0 } });
      return response({ items: [item], lowStockThreshold: 5, page: 1, pageSize: 20, total: 1 });
    });
    render(<InventoryManager />);
    await screen.findByText('Miniket Rice 5kg');
    fireEvent.click(screen.getByRole('button', { name: 'স্টক ইতিহাস' }));
    expect(await screen.findByText('ADJUSTMENT')).toBeTruthy();
    expect(screen.getByText('৪ → ৭')).toBeTruthy();
  });


  it('filters sales history and renders reconciled status totals', async () => {
    fetchMock.mockImplementation(async (url, init) => {
      const path = String(url);
      if (path.includes('/seller/inventory/offline-sales') && (!init?.method || init.method === 'GET')) {
        return response({
          items: [],
          total: 3,
          page: 1,
          pageSize: 20,
          totals: { recordCount: 3, completedCount: 2, voidedCount: 1, completedAmount: 650, voidedAmount: 150 },
        });
      }
      return response({ items: [item], lowStockThreshold: 5, page: 1, pageSize: 20, total: 1 });
    });
    render(<InventoryManager />);
    expect(await screen.findByText('বিক্রয়ের ইতিহাস')).toBeTruthy();
    expect(await screen.findByText('৳৬৫০')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('পণ্যের নাম'), { target: { value: 'Rice' } });
    fireEvent.click(screen.getByRole('button', { name: 'ফিল্টার দেখুন' }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) =>
      String(url).includes('/seller/inventory/offline-sales?') && String(url).includes('product=Rice'),
    )).toBe(true));
    expect(screen.getByText(/৩ টি রেকর্ড/)).toBeTruthy();
  });
});
