/* eslint-disable @typescript-eslint/no-unused-vars */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { localeStore, tokenStore } from '../../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));
vi.mock('next/image', () => ({
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  default: ({ unoptimized: _u, ...props }: React.ImgHTMLAttributes<HTMLImageElement> & { unoptimized?: boolean }) => <img {...props} />,
}));

import { ProductPage, formatAttributeValue } from '../catalogue/ProductPage';

const json = (data: unknown) =>
  new Response(JSON.stringify({ data }), { status: 200, headers: { 'Content-Type': 'application/json' } });

const offer = (over: Record<string, unknown> = {}) => ({
  listingId: 'l1', productId: 'p1', variantId: 'v1', title: 'Phone', productName: { id: 'p1', nameEn: 'Phone', nameBn: 'ফোন', model: null },
  variant: { key: '128gb', attributes: {} }, shop: { id: 's1', name: 'Gadget Hub', slug: 'gh' },
  branch: { id: 'b1', name: 'Main', area: 'Uttara', district: 'Dhaka', addressLine: '1', distanceKm: null },
  condition: 'NEW', price: 20000, regularPrice: 20000, discountPercent: 0, inStock: true, warranty: null, returnDays: null,
  total: null, labels: [], media: [], ...over,
});

const product = (over: Record<string, unknown> = {}) => ({
  id: 'p1', nameEn: 'Phone', nameBn: 'ফোন', model: 'X1', description: 'A phone', attributes: { Display: '6.1 inch', Colours: ['Black', 'Blue'], '5G': true },
  category: { id: 'c', nameEn: 'Mobiles', nameBn: 'মোবাইল' }, brand: null,
  variants: [
    { id: 'v1', variantKey: '128gb', attributes: { Storage: '128 GB' } },
    { id: 'v2', variantKey: '256gb', attributes: { Storage: '256 GB' } },
  ], ...over,
});

describe('product details page (FR-CUS-012)', () => {
  const fetchMock = vi.fn<typeof fetch>();
  const serve = (p: unknown, offers: unknown[]) =>
    fetchMock.mockImplementation(async (url) => (String(url).includes('/offers') ? json({ items: offers }) : json(p)));

  beforeEach(() => {
    tokenStore.set(null);
    localeStore.set('en');
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows "Not stated" for a missing warranty and return policy', async () => {
    serve(product(), [offer()]);
    render(<ProductPage id="p1" initialLocale="en" />);
    await screen.findByText('Gadget Hub');
    expect(screen.getByText(/Warranty: Not stated/)).toBeTruthy();
    expect(screen.getByText(/Returns: Not stated/)).toBeTruthy();
  });

  it("shows the seller's saved warranty and return days", async () => {
    serve(product(), [offer({ warranty: '12 months brand warranty', returnDays: 7 })]);
    render(<ProductPage id="p1" initialLocale="en" />);
    await screen.findByText('Gadget Hub');
    expect(screen.getByText(/Warranty: 12 months brand warranty/)).toBeTruthy();
    expect(screen.getByText(/Returns: 7 days/)).toBeTruthy();
    expect(screen.queryByText(/Warranty: Not stated/)).toBeNull();
  });

  it.each([
    ['NEW', 'New'], ['USED', 'Used'], ['REFURBISHED', 'Refurbished'], ['OPEN_BOX', 'Open box'],
  ])('labels condition %s as %s', async (condition, label) => {
    serve(product(), [offer({ condition })]);
    render(<ProductPage id="p1" initialLocale="en" />);
    await screen.findByText('Gadget Hub');
    expect(screen.getByText(new RegExp(`· ${label}$`))).toBeTruthy();
  });

  it('localizes condition, warranty and returns in Bangla', async () => {
    localeStore.set('bn');
    serve(product(), [offer({ condition: 'OPEN_BOX' })]);
    render(<ProductPage id="p1" initialLocale="bn" />);
    await screen.findByText('Gadget Hub');
    expect(screen.getByText(/ওপেন বক্স/)).toBeTruthy();
    expect(screen.getByText(/ওয়ারেন্টি: উল্লেখ নেই/)).toBeTruthy();
    expect(screen.getByText(/ফেরত: উল্লেখ নেই/)).toBeTruthy();
  });

  it('lists specifications from the product attributes', async () => {
    serve(product(), [offer()]);
    render(<ProductPage id="p1" initialLocale="en" />);
    const section = await screen.findByLabelText('Specifications');
    expect(within(section).getByText('Display')).toBeTruthy();
    expect(within(section).getByText('6.1 inch')).toBeTruthy();
    expect(within(section).getByText('Black, Blue')).toBeTruthy();
    expect(within(section).getByText('Yes')).toBeTruthy();
  });

  it('omits the specifications section when there are none', async () => {
    serve(product({ attributes: {} }), [offer()]);
    render(<ProductPage id="p1" initialLocale="en" />);
    await screen.findByText('Gadget Hub');
    expect(screen.queryByLabelText('Specifications')).toBeNull();
  });

  it('lets the customer choose a variant and filters the offers', async () => {
    serve(product(), [
      offer(),
      offer({ listingId: 'l2', variantId: 'v2', shop: { id: 's2', name: 'Mobile Mart', slug: 'mm' }, price: 25000, regularPrice: 25000 }),
    ]);
    render(<ProductPage id="p1" initialLocale="en" />);
    await screen.findByText('Gadget Hub');
    expect(screen.getByText('Mobile Mart')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Variant'), { target: { value: 'v2' } });
    expect(screen.queryByText('Gadget Hub')).toBeNull();
    expect(screen.getByText('Mobile Mart')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Variant'), { target: { value: '' } });
    expect(screen.getByText('Gadget Hub')).toBeTruthy();
  });

  it('says so when no shop sells the chosen variant', async () => {
    serve(product(), [offer()]);
    render(<ProductPage id="p1" initialLocale="en" />);
    await screen.findByText('Gadget Hub');
    fireEvent.change(screen.getByLabelText('Variant'), { target: { value: 'v2' } });
    expect(screen.getByText('No shop is selling this variant right now.')).toBeTruthy();
  });

  it('hides the variant selector for a single-variant product', async () => {
    serve(product({ variants: [{ id: 'v1', variantKey: 'default', attributes: {} }] }), [offer()]);
    render(<ProductPage id="p1" initialLocale="en" />);
    await screen.findByText('Gadget Hub');
    expect(screen.queryByLabelText('Variant')).toBeNull();
  });

  it('renders seller photos with alternative text', async () => {
    serve(product(), [offer({ media: [{ id: 'm1', type: 'IMAGE', url: 'https://img.test/a.jpg', videoUrl: null, altText: 'Front of the phone', position: 0 }] })]);
    render(<ProductPage id="p1" initialLocale="en" />);
    const img = (await screen.findByAltText('Front of the phone')) as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('https://img.test/a.jpg');
  });

  it('formats attribute values', () => {
    expect(formatAttributeValue(null)).toBe('—');
    expect(formatAttributeValue('')).toBe('—');
    expect(formatAttributeValue(['a', 2])).toBe('a, 2');
    expect(formatAttributeValue(false)).toBe('No');
    expect(formatAttributeValue({ a: 1 })).toBe('{"a":1}');
    expect(formatAttributeValue(0)).toBe('0');
  });
});
