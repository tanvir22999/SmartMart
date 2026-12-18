import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { tokenStore } from '../../lib/api-client';
import { ProductReviewQueue } from '../admin/ProductReviewQueue';
import { AdminCatalogue } from '../admin/AdminCatalogue';

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const product = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  nameEn: `Phone ${id}`,
  nameBn: `ফোন ${id}`,
  model: 'X1',
  status: 'PENDING',
  attributes: { ram: '8GB' },
  createdAt: '2026-12-10T08:00:00Z',
  category: { id: 'c1', nameEn: 'Phones' },
  brand: { id: 'b1', name: 'Acme' },
  variants: [{ id: 'v1', variantKey: 'black-128', gtin: '1234567890123', attributes: { colour: 'black' } }],
  ...over,
});

describe('Admin product review queue', () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => {
    tokenStore.set('admin-token');
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  const url = (i: number) => String(fetchMock.mock.calls[i][0]);
  const body = (i: number) => JSON.parse(String(fetchMock.mock.calls[i][1]?.body));

  it('shows pending products with their details and an empty state when none remain', async () => {
    fetchMock.mockResolvedValueOnce(json([product('p1')]));
    render(<ProductReviewQueue locale="en" />);
    await screen.findByText('Phone p1');
    expect(url(0)).toMatch(/\/admin\/products\?status=PENDING$/);
    expect(screen.getByText('Acme')).toBeTruthy();
    expect(screen.getByText(/ram: 8GB/)).toBeTruthy();
    expect(screen.getByText(/black-128/)).toBeTruthy();
  });

  it('approves a product, removes it from the queue and confirms visibility to customers', async () => {
    fetchMock
      .mockResolvedValueOnce(json([product('p1')]))
      .mockResolvedValueOnce(json({ id: 'p1', status: 'ACTIVE' }));
    render(<ProductReviewQueue locale="en" />);
    await screen.findByText('Phone p1');
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await screen.findByText(/approved\. It can now appear in customer search/);
    expect(url(1)).toMatch(/\/admin\/products\/p1\/decision$/);
    expect(body(1)).toEqual({ decision: 'APPROVE' });
    expect(screen.queryByText('Phone p1')).toBeNull();
    expect(screen.getByText('No products are waiting for review.')).toBeTruthy();
  });

  it('requires a reason to reject and sends it', async () => {
    fetchMock
      .mockResolvedValueOnce(json([product('p1')]))
      .mockResolvedValueOnce(json({ id: 'p1', status: 'REJECTED' }));
    render(<ProductReviewQueue locale="en" />);
    await screen.findByText('Phone p1');
    fireEvent.click(screen.getByRole('button', { name: 'Reject…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm rejection' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Enter a reason before rejecting.');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByLabelText('Reason for rejection'), { target: { value: '  Duplicate listing  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm rejection' }));
    await screen.findByText(/rejected\./);
    expect(body(1)).toEqual({ decision: 'REJECT', reason: 'Duplicate listing' });
  });

  it('refreshes the list when another admin already decided (409)', async () => {
    fetchMock
      .mockResolvedValueOnce(json([product('p1')]))
      .mockResolvedValueOnce(json({ message: 'This product was already reviewed.' }, 409))
      .mockResolvedValueOnce(json([]));
    render(<ProductReviewQueue locale="en" />);
    await screen.findByText('Phone p1');
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await screen.findByText(/Another admin already reviewed/);
    await waitFor(() => expect(screen.queryByText('Phone p1')).toBeNull());
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('switches to approved products, which have no decision buttons', async () => {
    fetchMock
      .mockResolvedValueOnce(json([]))
      .mockResolvedValueOnce(json([product('p2', { status: 'ACTIVE' })]));
    render(<ProductReviewQueue locale="en" />);
    await screen.findByText('No products are waiting for review.');
    fireEvent.click(screen.getByRole('button', { name: 'Approved' }));
    await screen.findByText('Phone p2');
    expect(url(1)).toMatch(/status=ACTIVE$/);
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  });

  it('explains a missing or non-admin session', async () => {
    fetchMock.mockResolvedValue(json({ message: 'Forbidden' }, 403));
    render(<ProductReviewQueue locale="en" />);
    expect((await screen.findByRole('alert')).textContent).toMatch(/administrator account/);
  });

  it('renders Bangla names and labels', async () => {
    fetchMock.mockResolvedValueOnce(json([product('p1')]));
    render(<ProductReviewQueue locale="bn" />);
    await screen.findByText('ফোন p1');
    expect(screen.getByRole('button', { name: 'অনুমোদন' })).toBeTruthy();
  });

  it('is wrapped in the admin header navigation', async () => {
    fetchMock.mockResolvedValue(json([]));
    render(<AdminCatalogue />);
    expect(await screen.findAllByRole('link', { name: 'পণ্য পর্যালোচনা' })).not.toHaveLength(0);
  });
});
