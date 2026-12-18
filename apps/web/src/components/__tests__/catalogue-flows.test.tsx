import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { localeStore, tokenStore } from '../../lib/api-client';
import { buildAttributePayload, toQuery } from '../../lib/catalogue';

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
  });
  afterEach(() => vi.unstubAllGlobals());

  it('splits attribute values by type and placement', () => {
    const defs = [
      { key: 'ram_gb', labelEn: '', labelBn: '', dataType: 'NUMBER', unit: null, isRequired: true, isVariant: false },
      { key: 'waterproof', labelEn: '', labelBn: '', dataType: 'BOOLEAN', unit: null, isRequired: false, isVariant: false },
      { key: 'colour', labelEn: '', labelBn: '', dataType: 'TEXT', unit: null, isRequired: false, isVariant: true },
    ] as const;
    expect(buildAttributePayload([...defs], { ram_gb: '8', waterproof: 'false', colour: ' Red ', ignored: 'x' })).toEqual({
      attributes: { ram_gb: 8, waterproof: false },
      variantAttributes: { colour: 'Red' },
    });
    expect(buildAttributePayload([...defs], { ram_gb: '', colour: '' })).toEqual({ attributes: {}, variantAttributes: {} });
  });

  it('builds queries without empty values and parses filters from the URL', () => {
    expect(toQuery({ q: 'rice', minPrice: undefined, inStock: true, page: '' })).toBe('?q=rice&inStock=true');
    expect(toQuery({})).toBe('');
    const f = parseFilters(new URLSearchParams('q=চাল&minPrice=10&condition=BOGUS&sort=price&inStock=true'));
    expect(f).toMatchObject({ q: 'চাল', minPrice: 10, condition: undefined, sort: 'price', inStock: true, page: 1 });
  });

  it('shows search results from the API using URL filters', async () => {
    currentParams = new URLSearchParams('q=rice&sort=price');
    fetchMock.mockImplementation(async (url) =>
      String(url).includes('/categories')
        ? json([])
        : json({ items: [{ productId: 'p1', nameEn: 'Miniket Rice', nameBn: 'মিনিকেট চাল', model: null, brand: 'Pran', category: { id: 'c', nameEn: 'Grocery', nameBn: 'মুদি' }, shopCount: 2, lowestPrice: 980, nearestDistanceKm: null, inStock: true }], page: 1, pageSize: 20, total: 1 }),
    );
    render(<SearchPage initialLocale="en" />);
    expect(await screen.findByText('Miniket Rice')).toBeTruthy();
    const call = urls().find((u) => u.includes('/search/products'))!;
    expect(call).toContain('q=rice');
    expect(call).toContain('sort=price');
    expect(screen.getByText('In stock')).toBeTruthy();
  });

  it('shows empty and error states for search', async () => {
    fetchMock.mockImplementation(async (url) =>
      String(url).includes('/categories') ? json([]) : json({ items: [], page: 1, pageSize: 20, total: 0 }),
    );
    const { unmount } = render(<SearchPage initialLocale="en" />);
    expect(await screen.findByText('No products match your search.')).toBeTruthy();
    unmount();

    fetchMock.mockReset();
    fetchMock.mockImplementation(async (url) =>
      String(url).includes('/categories') ? json([]) : json({ message: 'Boom' }, 500),
    );
    render(<SearchPage initialLocale="en" />);
    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('pushes a new URL when a filter changes', async () => {
    fetchMock.mockImplementation(async (url) =>
      String(url).includes('/categories') ? json([]) : json({ items: [], page: 1, pageSize: 20, total: 0 }),
    );
    render(<SearchPage initialLocale="en" />);
    await screen.findByText('No products match your search.');
    fireEvent.click(screen.getByLabelText('In stock only'));
    expect(push).toHaveBeenCalledWith('/search?inStock=true&page=1');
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
    fetchMock.mockResolvedValue(json({ items: [offer(), offer({ listingId: 'l2' })], differentProducts: true }));
    render(<ComparePage initialLocale="en" />);
    expect(await screen.findByRole('note')).toBeTruthy();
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

  it('lists seller listings and validates the price before creating one', async () => {
    fetchMock.mockImplementation(async (url, init) => {
      const u = String(url);
      if (u.includes('/seller/listings') && init?.method === 'POST') return json({ listing: {}, published: true, notPublishedReason: null }, 201);
      if (u.includes('/seller/listings')) return json({ items: [{ id: 'x', sku: 'SM-1', title: 'My Rice', condition: 'NEW', regularPrice: '1000', salePrice: null, effectivePrice: 1000, status: 'ACTIVE', variant: { id: 'v', product: { id: 'p', nameEn: 'Rice', nameBn: null, status: 'ACTIVE' } }, stock: [{ branchId: 'b', onHand: 5, reserved: 1, available: 4 }] }], page: 1, pageSize: 20, total: 1 });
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

  it('asks for the category attributes of a new product and sends them split by product and variant', async () => {
    fetchMock.mockImplementation(async (url, init) => {
      const u = String(url);
      if (u.includes('/categories/c1/attributes')) {
        return json([
          { key: 'ram_gb', labelEn: 'RAM', labelBn: 'র‍্যাম', dataType: 'NUMBER', unit: 'GB', isRequired: true, isVariant: false },
          { key: 'storage', labelEn: 'Storage', labelBn: 'স্টোরেজ', dataType: 'TEXT', unit: null, isRequired: false, isVariant: true },
        ]);
      }
      if (u.includes('/categories')) return json([{ id: 'c1', name: 'Phones', slug: 'phones', children: [] }]);
      if (u.includes('/seller/listings') && init?.method === 'POST') return json({ listing: {}, published: false, notPublishedReason: 'PRODUCT_PENDING_APPROVAL' }, 201);
      if (u.includes('/seller/listings')) return json({ items: [], page: 1, pageSize: 20, total: 0 });
      if (u.includes('/seller/business')) return json({ shops: [{ branches: [{ id: 'b', name: 'Main', area: 'Uttara' }] }] });
      if (u.includes('/seller/catalog/match')) return json({ exact: false, candidates: [] });
      return json([]);
    });
    render(<ListingsManager initialLocale="en" />);
    fireEvent.click(await screen.findByText('+ New listing'));
    fireEvent.change(screen.getByLabelText('Product name'), { target: { value: 'Galaxy X' } });
    fireEvent.click(screen.getByText('Find in catalogue'));
    const category = await screen.findByLabelText('Category');
    fireEvent.change(category, { target: { value: 'c1' } });
    expect(await screen.findByLabelText('RAM (GB) *')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Price ৳'), { target: { value: '500' } });
    fireEvent.click(screen.getByText('Save listing'));
    expect((await screen.findByRole('alert')).textContent).toBe('Fill in: RAM');
    expect(fetchMock.mock.calls.some((c) => c[1]?.method === 'POST')).toBe(false);

    fireEvent.change(screen.getByLabelText('RAM (GB) *'), { target: { value: '8' } });
    fireEvent.change(screen.getByLabelText('Storage'), { target: { value: '128GB' } });
    fireEvent.click(screen.getByText('Save listing'));
    await waitFor(() => expect(fetchMock.mock.calls.some((c) => c[1]?.method === 'POST')).toBe(true));
    const post = fetchMock.mock.calls.find((c) => c[1]?.method === 'POST')!;
    expect(JSON.parse(String(post[1]?.body)).newProduct).toEqual({
      nameEn: 'Galaxy X', categoryId: 'c1', attributes: { ram_gb: 8 }, variantAttributes: { storage: '128GB' },
    });
  });
});
