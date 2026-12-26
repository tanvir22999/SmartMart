/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text, @typescript-eslint/no-unused-vars */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { localeStore, tokenStore } from '../../lib/api-client';
import { normalizeListingMedia, toQuery } from '../../lib/catalogue';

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
        /* eslint-enable @next/next/no-img-element, jsx-a11y/alt-text, @typescript-eslint/no-unused-vars */
  default: ({ unoptimized: _unoptimized, alt = "", ...props }: React.ImgHTMLAttributes<HTMLImageElement> & { unoptimized?: boolean }) => { void _unoptimized; return <img alt={alt} {...props} />; },
}));

import { SearchPage, parseFilters } from '../catalogue/SearchPage';
import { ProductPage } from '../catalogue/ProductPage';
import { ComparePage } from '../catalogue/ComparePage';
import { ListingsManager } from '../seller/ListingsManager';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(status >= 400 ? data : { data }), { status, headers: { 'Content-Type': 'application/json' } });

const offer = (over: Record<string, unknown> = {}) => ({
  listingId: 'l1', productId: 'p1', variantId: 'v1', title: 'Rice', productName: { id: 'p1', nameEn: 'Rice', nameBn: 'চাল', model: null },
  variant: { key: 'default', attributes: {} }, shop: { id: 's1', name: 'Daily Needs', slug: 'daily' },
  branch: { id: 'b1', name: 'Main', area: 'Uttara', district: 'Dhaka', addressLine: '1', distanceKm: 1.2 },
  condition: 'NEW', price: 980, regularPrice: 1000, discountPercent: 2, inStock: true, warranty: null, returnDays: null,
  total: 980, labels: ['CHEAPEST'], ...over,
});

describe('catalogue screens', () => {
  const fetchMock = vi.fn<typeof fetch>();
  const urls = () => fetchMock.mock.calls.map((c) => String(c[0]));

  beforeEach(() => {
    tokenStore.set(null);
    localeStore.set('en');
    push.mockReset();
    currentParams = new URLSearchParams();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:test-image'),
      revokeObjectURL: vi.fn(),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('normalizes missing and malformed media from legacy API payloads', () => {
    expect(normalizeListingMedia(undefined)).toEqual([]);
    expect(normalizeListingMedia(null)).toEqual([]);
    expect(normalizeListingMedia({ items: [] })).toEqual([]);
    expect(normalizeListingMedia([
      null,
      { id: 'invalid', type: 'AUDIO' },
      { id: 'image-1', type: 'IMAGE', altText: 'Rice bag', url: '/api/v1/files/listing-media/image-1', sortOrder: 1, isCover: true },
    ])).toEqual([{
      id: 'image-1',
      type: 'IMAGE',
      fileId: null,
      altText: 'Rice bag',
      videoUrl: null,
      sortOrder: 1,
      isCover: true,
      url: '/api/v1/files/listing-media/image-1',
    }]);
  });

  it('builds queries without empty values and parses filters from the URL', () => {
    expect(toQuery({ q: 'rice', minPrice: undefined, inStock: true, page: '' })).toBe('?q=rice&inStock=true');
    expect(toQuery({})).toBe('');
    const f = parseFilters(new URLSearchParams('q=চাল&brandId=brand-1&minPrice=10&condition=BOGUS&sort=price&inStock=true'));
    expect(f).toMatchObject({ q: 'চাল', brandId: 'brand-1', minPrice: 10, condition: undefined, sort: 'price', inStock: true, page: 1 });
    expect(parseFilters(new URLSearchParams('lat=23.8&lng=90.4&radiusKm=10'))).toMatchObject({ lat: 23.8, lng: 90.4, radiusKm: 10 });
    expect(parseFilters(new URLSearchParams('inStock=false')).inStock).toBe(false);
  });

  it('shows search results from the API using URL filters', async () => {
    currentParams = new URLSearchParams('q=rice&sort=price');
    fetchMock.mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes('/categories')) return json([]);
      if (u.includes('/brands')) return json([{ id: 'brand1', name: 'Pran', nameBn: 'প্রাণ' }]);
      return json({ items: [{ productId: 'p1', nameEn: 'Miniket Rice', nameBn: 'মিনিকেট চাল', model: null, brand: 'Pran', category: { id: 'c', nameEn: 'Grocery', nameBn: 'মুদি' }, shopCount: 2, lowestPrice: 980, nearestDistanceKm: null, inStock: true }], page: 1, pageSize: 20, total: 1 });
    });
    render(<SearchPage initialLocale="en" />);
    expect(await screen.findByText('Miniket Rice')).toBeTruthy();
    const call = urls().find((u) => u.includes('/search/products'))!;
    expect(call).toContain('q=rice');
    expect(call).toContain('sort=price');
    expect(screen.getAllByText('In stock').length).toBeGreaterThan(0);
  });

  it('keeps Bangla search queries intact through the URL and catalogue API', async () => {
    currentParams = new URLSearchParams('q=চাল');
    fetchMock.mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes('/categories') || u.includes('/brands')) return json([]);
      return json({ items: [], page: 1, pageSize: 20, total: 0 });
    });
    render(<SearchPage initialLocale="bn" />);
    await screen.findByText(/কোনো পণ্য পাওয়া যায়নি|কোনো পণ্য মেলেনি|পণ্য পাওয়া যায়নি/);
    const call = urls().find((u) => u.includes('/search/products'));
    expect(call).toBeTruthy();
    expect(new URLSearchParams(call!.split('?')[1] ?? '').get('q')).toBe('চাল');
    expect(screen.getByRole('searchbox')).toBeTruthy();
  });

  it('previews an image locally and explains that catalogue matching currently uses text', async () => {
    fetchMock.mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes('/categories') || u.includes('/brands')) return json([]);
      return json({ items: [], page: 1, pageSize: 20, total: 0 });
    });
    render(<SearchPage initialLocale="en" />);
    const file = new File(['image-bytes'], 'rice.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByLabelText('Add product image'), { target: { files: [file] } });
    expect(await screen.findByAltText('Selected product reference')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Search products' }));
    expect((await screen.findAllByText(/Image matching is planned for the AI search phase/)).length).toBeGreaterThan(0);
  });

  it('shows empty and error states for search', async () => {
    fetchMock.mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes('/categories') || u.includes('/brands')) return json([]);
      return json({ items: [], page: 1, pageSize: 20, total: 0 });
    });
    const { unmount } = render(<SearchPage initialLocale="en" />);
    expect(await screen.findByText(/No products match your search/)).toBeTruthy();
    unmount();

    fetchMock.mockReset();
    fetchMock.mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes('/categories') || u.includes('/brands')) return json([]);
      return json({ message: 'Boom' }, 500);
    });
    render(<SearchPage initialLocale="en" />);
    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('pushes a new URL when a filter changes', async () => {
    fetchMock.mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes('/categories') || u.includes('/brands')) return json([]);
      return json({ items: [], page: 1, pageSize: 20, total: 0 });
    });
    render(<SearchPage initialLocale="en" />);
    await screen.findByText(/No products match your search/);
    fireEvent.change(screen.getByLabelText('Stock availability'), { target: { value: 'true' } });
    expect(push).toHaveBeenCalledWith('/search?inStock=true&page=1');
  });

  it('filters search results by brand and keeps the selection in the URL', async () => {
    fetchMock.mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes('/categories')) return json([]);
      if (u.includes('/brands')) return json([{ id: 'brand-1', name: 'Acme', nameBn: 'এক্মে' }]);
      return json({ items: [], page: 1, pageSize: 20, total: 0 });
    });
    render(<SearchPage initialLocale="en" />);
    await screen.findByRole('option', { name: 'Acme' });
    fireEvent.change(screen.getByLabelText('Brand'), { target: { value: 'brand-1' } });
    expect(push).toHaveBeenCalledWith('/search?brandId=brand-1&page=1');
  });

  it('lists offers with labels and links to compare after two are chosen', async () => {
    fetchMock.mockImplementation(async (url) =>
      String(url).includes('/offers')
        ? json({ items: [offer(), offer({ listingId: 'l2', shop: { id: 's2', name: 'Fresh Basket', slug: 'f' }, price: 1100, labels: [] })] })
        : json({ id: 'p1', nameEn: 'Miniket Rice', nameBn: null, model: null, description: null, attributes: {}, category: { id: 'c', nameEn: 'Grocery', nameBn: 'মুদি' }, brand: null, variants: [] }),
    );
    render(<ProductPage id="p1" initialLocale="en" />);
    expect(await screen.findByText('Daily Needs')).toBeTruthy();
    expect(screen.getByText('Cheapest')).toBeTruthy();
    const boxes = screen.getAllByRole('checkbox');
    fireEvent.click(boxes[0]);
    expect(screen.queryByText(/Compare 2/)).toBeNull();
    fireEvent.click(boxes[1]);
    const link = screen.getByText('Compare 2').closest('a')!;
    expect(link.getAttribute('href')).toBe('/compare?ids=l1%2Cl2');
  });

  it('shows a not-found message for a missing product', async () => {
    fetchMock.mockImplementation(async () => json({ message: 'nope' }, 404));
    render(<ProductPage id="missing" initialLocale="en" />);
    expect(await screen.findByText('This product was not found.')).toBeTruthy();
  });

  it('compares offers and warns when products differ', async () => {
    currentParams = new URLSearchParams('ids=l1,l2');
    fetchMock.mockResolvedValue(json({ items: [offer({ total: null }), offer({ listingId: 'l2', total: null })], differentProducts: true }));
    render(<ComparePage initialLocale="en" />);
    expect(await screen.findByRole('note')).toBeTruthy();
    expect(await screen.findAllByText('Delivery charge unavailable')).toHaveLength(2);
    expect(screen.getAllByText('Not stated')).toHaveLength(4);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/compare');
    expect(JSON.parse(String(init?.body))).toEqual({ listingIds: ['l1', 'l2'] });
  });

  it('refuses to compare fewer than two offers without calling the API', async () => {
    currentParams = new URLSearchParams('ids=l1');
    render(<ComparePage initialLocale="en" />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks a signed-out seller to sign in', async () => {
    fetchMock.mockImplementation(async () => json({ message: 'Unauthorized' }, 401));
    render(<ListingsManager initialLocale="en" />);
    expect(await screen.findByText('Please sign in with your business account.')).toBeTruthy();
  });

  it('collects required product and variant attributes from the selected category', async () => {
    fetchMock.mockImplementation(async (url, init) => {
      const u = String(url);
      if (u.includes('/brands')) return json([{ id: 'brand1', name: 'Acme', nameBn: 'এক্মে' }]);
      if (u.includes('/categories')) return json([{
        id: 'cat1',
        name: 'Electronics',
        slug: 'electronics',
        attributes: [
          { key: 'storage', labelEn: 'Storage', labelBn: 'স্টোরেজ', dataType: 'TEXT', unit: null, isRequired: true, isVariant: false },
          { key: 'ram', labelEn: 'RAM', labelBn: 'র‍্যাম', dataType: 'NUMBER', unit: 'GB', isRequired: true, isVariant: true },
        ],
        children: [],
      }]);
      if (u.includes('/seller/listings') && init?.method === 'POST') return json({ listing: {}, published: false, notPublishedReason: 'PRODUCT_PENDING_APPROVAL' }, 201);
      if (u.includes('/seller/listings')) return json({ items: [], page: 1, pageSize: 20, total: 0 });
      if (u.includes('/seller/business')) return json({ shops: [{ branches: [{ id: 'b1', name: 'Main', area: 'Uttara' }] }] });
      if (u.includes('/seller/catalog/match')) return json({ exact: false, candidates: [] });
      return json([]);
    });

    render(<ListingsManager initialLocale="en" />);
    expect(await screen.findByText('You have no listings yet.')).toBeTruthy();
    fireEvent.click(screen.getByText('+ New listing'));
    fireEvent.change(screen.getByLabelText('Product name'), { target: { value: 'Test laptop' } });
    fireEvent.click(screen.getByText('Find in catalogue'));

    await screen.findByRole('option', { name: 'Electronics' });
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'cat1' } });
    await screen.findByRole('option', { name: 'Acme' });
    fireEvent.change(screen.getByLabelText('Brand'), { target: { value: 'brand1' } });
    fireEvent.change(screen.getByLabelText('Storage'), { target: { value: '512GB' } });
    fireEvent.change(screen.getByLabelText('RAM'), { target: { value: '8' } });
    fireEvent.change(screen.getByLabelText('Price ৳'), { target: { value: '50000' } });
    fireEvent.change(screen.getByLabelText('Opening stock'), { target: { value: '2' } });
    fireEvent.click(screen.getByText('Save listing'));

    await waitFor(() => expect(fetchMock.mock.calls.some((c) => c[1]?.method === 'POST')).toBe(true));
    const post = fetchMock.mock.calls.find((c) => c[1]?.method === 'POST')!;
    expect(JSON.parse(String(post[1]?.body))).toMatchObject({
      newProduct: {
        categoryId: 'cat1',
        brandId: 'brand1',
        attributes: { storage: '512GB' },
        variantAttributes: { ram: 8 },
      },
    });
  });

  it('keeps the seller media editor usable when a legacy response omits media', async () => {
    fetchMock.mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes('/seller/listings')) return json({
        items: [{
          id: 'legacy-listing', sku: 'SM-LEGACY', title: 'Legacy Rice', condition: 'NEW',
          regularPrice: '1000', salePrice: null, effectivePrice: 1000, status: 'ACTIVE',
          variant: { id: 'v', product: { id: 'p', nameEn: 'Rice', nameBn: null, status: 'ACTIVE' } },
          stock: [{ branchId: 'b', onHand: 5, reserved: 1, available: 4 }],
          // Deliberately emulate a cached response from before FR-SEL-008 added `media`.
        }],
        page: 1, pageSize: 20, total: 1,
      });
      if (u.includes('/seller/business')) return json({ shops: [{ branches: [{ id: 'b', name: 'Main', area: 'Uttara' }] }] });
      return json([]);
    });

    render(<ListingsManager initialLocale="en" />);
    expect(await screen.findByText('Legacy Rice')).toBeTruthy();
    fireEvent.click(screen.getByText('Manage photos'));
    expect(await screen.findByText('No product photos yet.')).toBeTruthy();
  });

  it('lists seller listings and validates the price before creating one', async () => {
    fetchMock.mockImplementation(async (url, init) => {
      const u = String(url);
      if (u.includes('/seller/listings') && init?.method === 'POST') return json({ listing: {}, published: true, notPublishedReason: null }, 201);
      if (u.includes('/seller/listings')) return json({ items: [{ id: 'x', sku: 'SM-1', title: 'My Rice', condition: 'NEW', regularPrice: '1000', salePrice: null, effectivePrice: 1000, status: 'ACTIVE', variant: { id: 'v', product: { id: 'p', nameEn: 'Rice', nameBn: null, status: 'ACTIVE' } }, stock: [{ branchId: 'b', onHand: 5, reserved: 1, available: 4 }], media: [] }], page: 1, pageSize: 20, total: 1 });
      if (u.includes('/seller/business')) return json({ shops: [{ branches: [{ id: 'b', name: 'Main', area: 'Uttara' }] }] });
      if (u.includes('/seller/catalog/match')) return json({ exact: false, candidates: [{ id: 'p', nameEn: 'Rice', nameBn: null, variants: [{ id: 'v', variantKey: 'default' }] }] });
      return json([]);
    });
    render(<ListingsManager initialLocale="en" />);
    expect(await screen.findByText('My Rice')).toBeTruthy();
    expect(screen.getByText(/Stock 4/)).toBeTruthy();

    fireEvent.click(screen.getByText('+ New listing'));
    fireEvent.change(screen.getByLabelText('Product name'), { target: { value: 'Rice' } });
    fireEvent.click(screen.getByText('Find in catalogue'));
    fireEvent.click(await screen.findByLabelText('Rice'));
    fireEvent.click(screen.getByText('Save listing'));
    expect((await screen.findByRole('alert')).textContent).toBe('Enter a price above 0.');
    expect(fetchMock.mock.calls.some((c) => c[1]?.method === 'POST')).toBe(false);

    fireEvent.change(screen.getByLabelText('Price ৳'), { target: { value: '1200' } });
    fireEvent.change(screen.getByLabelText('Opening stock'), { target: { value: '7' } });
    fireEvent.click(screen.getByText('Save listing'));
    await waitFor(() => expect(fetchMock.mock.calls.some((c) => c[1]?.method === 'POST')).toBe(true));
    const post = fetchMock.mock.calls.find((c) => c[1]?.method === 'POST')!;
    expect(JSON.parse(String(post[1]?.body))).toMatchObject({ variantId: 'v', regularPrice: 1200, stock: [{ branchId: 'b', quantity: 7 }] });
    expect(await screen.findByText('Listing published.')).toBeTruthy();
  });
});

