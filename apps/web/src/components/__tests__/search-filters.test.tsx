import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { localeStore, tokenStore } from '../../lib/api-client';

const push = vi.fn();
let currentParams = new URLSearchParams();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => currentParams,
}));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));
vi.mock('next/image', () => ({
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text, @typescript-eslint/no-unused-vars
  default: ({ unoptimized: _u, ...props }: React.ImgHTMLAttributes<HTMLImageElement> & { unoptimized?: boolean }) => <img {...props} />,
}));

import { SearchPage, parseFilters } from '../catalogue/SearchPage';

const json = (data: unknown) =>
  new Response(JSON.stringify({ data }), { status: 200, headers: { 'Content-Type': 'application/json' } });

const emptyResult = { items: [], page: 1, pageSize: 20, total: 0 };

describe('search filters, sorting and paging (FR-CUS-009, FR-CUS-010)', () => {
  const fetchMock = vi.fn<typeof fetch>();
  const urls = () => fetchMock.mock.calls.map((c) => String(c[0]));
  const searchCalls = () => urls().filter((u) => u.includes('/search/products'));

  beforeEach(() => {
    tokenStore.set(null);
    localeStore.set('en');
    push.mockReset();
    currentParams = new URLSearchParams();
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes('/categories') || u.includes('/brands')) return json([]);
      return json(emptyResult);
    });
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  describe('parseFilters with malformed URL parameters', () => {
    it('ignores non-numeric and non-finite numbers instead of passing NaN to the API', () => {
      const f = parseFilters(new URLSearchParams('minPrice=abc&maxPrice=Infinity&lat=x&lng=&radiusKm=NaN'));
      expect(f.minPrice).toBeUndefined();
      expect(f.maxPrice).toBeUndefined();
      expect(f.lat).toBeUndefined();
      expect(f.lng).toBeUndefined();
      expect(f.radiusKm).toBeUndefined();
    });

    it('ignores negative prices', () => {
      const f = parseFilters(new URLSearchParams('minPrice=-5&maxPrice=-1'));
      expect(f.minPrice).toBeUndefined();
      expect(f.maxPrice).toBeUndefined();
    });

    it.each(['0', '-3', 'abc', '2.5', ''])('falls back to page 1 for page=%j', (value) => {
      expect(parseFilters(new URLSearchParams(`page=${value}`)).page).toBe(1);
    });

    it('keeps valid values, including zero price and a valid page', () => {
      const f = parseFilters(new URLSearchParams('minPrice=0&maxPrice=1500.5&page=3&lat=23.8&lng=90.4&radiusKm=5'));
      expect(f).toMatchObject({ minPrice: 0, maxPrice: 1500.5, page: 3, lat: 23.8, lng: 90.4, radiusKm: 5 });
    });
  });

  it('never sends NaN or negative page to the API for a malformed URL', async () => {
    currentParams = new URLSearchParams('q=rice&minPrice=abc&page=-2');
    render(<SearchPage initialLocale="en" />);
    await waitFor(() => expect(searchCalls().length).toBe(1));
    const call = searchCalls()[0]!;
    expect(call).not.toMatch(/NaN|Infinity/);
    expect(call).not.toContain('page=-2');
    expect(call).toContain('q=rice');
  });

  it('keeps a Bangla query intact in the API request', async () => {
    currentParams = new URLSearchParams('q=' + encodeURIComponent('চাল'));
    render(<SearchPage initialLocale="bn" />);
    await waitFor(() => expect(searchCalls().length).toBe(1));
    expect(decodeURIComponent(searchCalls()[0]!)).toContain('q=চাল');
  });

  it('pushes sort, condition and radius changes to the URL and resets to page 1', async () => {
    currentParams = new URLSearchParams('q=rice&page=3&lat=23.8&lng=90.4');
    render(<SearchPage initialLocale="en" />);
    await waitFor(() => expect(searchCalls().length).toBe(1));
    fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'price' } });
    expect(push).toHaveBeenLastCalledWith(expect.stringContaining('sort=price'));
    expect(push).toHaveBeenLastCalledWith(expect.stringContaining('page=1'));
    expect(push).toHaveBeenLastCalledWith(expect.stringContaining('q=rice'));
  });

  it('applies a price range on blur and clears it when the field is emptied', async () => {
    currentParams = new URLSearchParams('minPrice=100');
    render(<SearchPage initialLocale="en" />);
    await waitFor(() => expect(searchCalls().length).toBe(1));
    const max = screen.getByLabelText('Max ৳') as HTMLInputElement;
    fireEvent.change(max, { target: { value: '500' } });
    fireEvent.blur(max);
    expect(push).toHaveBeenLastCalledWith(expect.stringMatching(/minPrice=100.*maxPrice=500|maxPrice=500.*minPrice=100/));
    const min = screen.getByLabelText('Min ৳') as HTMLInputElement;
    fireEvent.change(min, { target: { value: '' } });
    fireEvent.blur(min);
    expect(String(push.mock.calls.at(-1)![0])).not.toContain('minPrice');
  });

  it('clears all filters with the reset control', async () => {
    currentParams = new URLSearchParams('q=rice&inStock=true&sort=price');
    render(<SearchPage initialLocale="en" />);
    await waitFor(() => expect(searchCalls().length).toBe(1));
    fireEvent.click(screen.getByRole('button', { name: /clear|reset/i }));
    expect(push).toHaveBeenLastCalledWith('/search');
  });

  it('paginates: next goes to page 2, previous is disabled on page 1', async () => {
    fetchMock.mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes('/categories') || u.includes('/brands')) return json([]);
      return json({
        items: [{ productId: 'p1', nameEn: 'Rice', nameBn: 'চাল', model: null, brand: null, category: { id: 'c', nameEn: 'G', nameBn: 'ম' }, shopCount: 1, lowestPrice: 10, nearestDistanceKm: null, inStock: true }],
        page: 1, pageSize: 20, total: 45,
      });
    });
    currentParams = new URLSearchParams('q=rice');
    render(<SearchPage initialLocale="en" />);
    await screen.findByText('Rice');
    expect(screen.getByText('1 / 3')).toBeTruthy();
    const buttons = screen.getAllByRole('button');
    const prev = buttons.find((b) => /prev|আগের/i.test(b.textContent ?? ''))!;
    const next = buttons.find((b) => /next|পরের/i.test(b.textContent ?? ''))!;
    expect((prev as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(next);
    expect(push).toHaveBeenLastCalledWith(expect.stringContaining('page=2'));
  });

  it('shows Bangla filter labels for the Bangla locale', async () => {
    localeStore.set('bn');
    render(<SearchPage initialLocale="bn" />);
    await waitFor(() => expect(searchCalls().length).toBe(1));
    expect(screen.getAllByText('ফিল্টার').length).toBeGreaterThan(0);
    expect(screen.getByLabelText('সাজান')).toBeTruthy();
    expect(screen.getByLabelText('সর্বনিম্ন ৳')).toBeTruthy();
  });
});
