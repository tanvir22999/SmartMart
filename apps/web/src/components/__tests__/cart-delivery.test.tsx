import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ShoppingCart } from '../customer/ShoppingCart';
import { LocaleProvider } from '../i18n/LocaleProvider';
import { tokenStore } from '../../lib/api-client';
import { classifyQuote, etaText } from '../../lib/cart-delivery';
import type { CartGroupView, CartView, DeliveryQuoteView, SavedAddress } from '../../lib/cart';

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));
vi.mock('next/image', () => ({ default: () => null }));

const quote = (over: Partial<DeliveryQuoteView> = {}): DeliveryQuoteView => ({
  addressId: 'addr-1', selectedMethod: 'HOME_DELIVERY', availableMethods: ['HOME_DELIVERY'], zoneMatched: true,
  freeDeliveryThreshold: 500, estimatedMinMinutes: 30, estimatedMaxMinutes: 60, deliveryCharge: 60, total: 260, ...over,
});

const group = (over: Partial<CartGroupView> = {}, q: Partial<DeliveryQuoteView> = {}): CartGroupView => {
  const deliveryQuote = quote(q);
  return {
    shop: { id: 'shop-1', name: 'Daily Needs' }, shopId: 'shop-1', shopName: 'Daily Needs',
    branchId: 'branch-1', branchName: 'Dhanmondi Branch', subtotal: 200, deliveryAvailable: true,
    deliveryQuote, deliveryCharge: deliveryQuote.deliveryCharge, total: deliveryQuote.total,
    items: [{
      id: 'item-1', listingId: 'l1', branchId: 'branch-1', quantity: 2, unitPrice: 100, acceptedUnitPrice: 100,
      liveAvailable: 10, acceptedAvailable: 10, lineSubtotal: 200, priceChanged: false, stockChanged: false,
      requiresAcknowledgement: false, quantityExceedsStock: false, unavailable: false, eligibleForCheckout: true,
      title: 'Rice', productNameEn: 'Miniket Rice', productNameBn: 'মিনিকেট চাল', shop: { id: 'shop-1', name: 'Daily Needs' },
      branch: { id: 'branch-1', name: 'Dhanmondi Branch', area: 'Dhanmondi', district: 'Dhaka', deliveryAvailable: true }, image: null,
    }],
    ...over,
  };
};

const cartOf = (groups: CartGroupView[], over: Partial<CartView> = {}): CartView => ({
  groups, itemCount: groups.length, subtotal: 200, deliveryCharge: 60, total: 260, ...over,
});

const addr = (id: string, area: string, isDefault = false): SavedAddress => ({
  id, label: null, recipient: 'Rahim', phone: '01712345678', district: 'Dhaka', area, line: 'House 1', lat: null, lng: null, isDefault,
});

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
const fail = (status = 500) => new Response(JSON.stringify({ message: 'Server error' }), { status, headers: { 'Content-Type': 'application/json' } });

describe('cart delivery quote (FR-CUS-033 / FR-CUS-014 / FR-SEL-028)', () => {
  const fetchMock = vi.fn<typeof fetch>();
  const calls = (match: RegExp, method = 'GET') =>
    fetchMock.mock.calls.filter(([input, init]) => match.test(String(input)) && (init?.method ?? 'GET') === method);

  /** Routes fetches; `cart(addressId)` may return a Response or a promise of one. */
  const serve = (handlers: {
    cart: (addressId: string | null) => Response | Promise<Response>;
    addresses?: () => Response | Promise<Response>;
    patch?: () => Response | Promise<Response>;
  }) => {
    fetchMock.mockImplementation(async (input, init) => {
      const url = new URL(String(input), 'http://localhost');
      const method = init?.method ?? 'GET';
      if (url.pathname.endsWith('/me/cart') && method === 'GET') return handlers.cart(url.searchParams.get('addressId'));
      if (url.pathname.endsWith('/me/addresses')) return (handlers.addresses ?? (() => ok({ items: [] })))();
      if (url.pathname.includes('/me/cart/items/') && method === 'PATCH') return (handlers.patch ?? (() => ok(cartOf([group()]))))();
      if (url.pathname.includes('/me/cart/items/') && method === 'DELETE') return new Response(null, { status: 204 });
      return fail(404);
    });
  };
  const renderCart = () => render(<LocaleProvider initialLocale="en"><ShoppingCart /></LocaleProvider>);

  beforeEach(() => {
    tokenStore.set('cart-delivery-token');
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    window.localStorage.clear();
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    tokenStore.set(null);
  });

  it('renders the server quote and keeps items subtotal, delivery charge and total separate', async () => {
    serve({ cart: () => ok(cartOf([group()])), addresses: () => ok({ items: [addr('addr-1', 'Dhanmondi', true)] }) });
    renderCart();
    const block = await screen.findByTestId('group-delivery-quote');
    expect(within(block).getByText('Home delivery')).toBeTruthy();
    expect(within(block).getByText('৳60')).toBeTruthy();
    expect(within(block).getByText(/About 30–60 minutes/)).toBeTruthy();
    expect(within(block).getByText(/Free delivery when this shop’s items subtotal reaches ৳500/)).toBeTruthy();
    expect(within(block).getByText('Branch: Dhanmondi Branch', { exact: false })).toBeTruthy();
    const summary = screen.getByRole('heading', { name: 'Cart summary' }).closest('aside')!;
    expect(within(summary).getByText('Items subtotal').nextElementSibling?.textContent).toBe('৳200');
    expect(within(summary).getByText('Delivery charge').nextElementSibling?.textContent).toBe('৳60');
    expect(within(summary).getByText('Total').nextElementSibling?.textContent).toBe('৳260');
  });

  it('never turns a null delivery charge into zero or "free", and withholds the total', async () => {
    const noAddress = group({ deliveryAvailable: false, deliveryCharge: null, total: null }, {
      addressId: null, selectedMethod: null, availableMethods: [], zoneMatched: false, deliveryCharge: null, total: null,
      freeDeliveryThreshold: null, estimatedMinMinutes: null, estimatedMaxMinutes: null,
    });
    serve({ cart: () => ok(cartOf([noAddress], { deliveryCharge: null, total: null })), addresses: () => ok({ items: [] }) });
    renderCart();
    const block = await screen.findByTestId('group-delivery-quote');
    expect(within(block).getByText(/Select or add a saved address to get a delivery quote/)).toBeTruthy();
    expect(block.textContent).not.toMatch(/৳0|free/i);
    const summary = screen.getByRole('heading', { name: 'Cart summary' }).closest('aside')!;
    expect(within(summary).getByText('Not available yet')).toBeTruthy();
    expect(within(summary).getByText('Shown once every delivery charge is available')).toBeTruthy();
    expect(summary.textContent).not.toContain('৳260');
    expect(await screen.findByRole('link', { name: 'Add an address' })).toBeTruthy(); // no saved addresses
  });

  it('distinguishes an unmatched delivery zone from other unavailable quotes', async () => {
    const noZone = group({ deliveryAvailable: false }, { selectedMethod: null, availableMethods: [], zoneMatched: false, deliveryCharge: null, total: null });
    serve({ cart: () => ok(cartOf([noZone], { deliveryCharge: null, total: null })), addresses: () => ok({ items: [addr('addr-1', 'Gulshan', true)] }) });
    renderCart();
    expect(await screen.findByText(/does not deliver to the selected address, and pickup is not offered/)).toBeTruthy();
  });

  it('shows pickup only when the server lists it, with no delivery charge and never as free delivery', async () => {
    const pickup = group({}, { selectedMethod: 'PICKUP', availableMethods: ['PICKUP'], zoneMatched: false, deliveryCharge: 0, total: 200, freeDeliveryThreshold: null, estimatedMinMinutes: null, estimatedMaxMinutes: null });
    const delivery = group({ shop: { id: 'shop-2', name: 'Green Mart' }, shopId: 'shop-2', shopName: 'Green Mart' }, { availableMethods: ['HOME_DELIVERY'] });
    serve({ cart: () => ok(cartOf([pickup, delivery])), addresses: () => ok({ items: [addr('addr-1', 'Dhanmondi', true)] }) });
    renderCart();
    const blocks = await screen.findAllByTestId('group-delivery-quote');
    expect(blocks[0].textContent).toContain('Pickup');
    expect(blocks[0].textContent).toContain('No delivery charge');
    expect(blocks[0].textContent).not.toMatch(/free/i);
    expect(blocks[1].textContent).not.toContain('Pickup');
  });

  it('lists other server-provided methods but does not offer a choice the API cannot apply', async () => {
    const both = group({}, { availableMethods: ['HOME_DELIVERY', 'PICKUP'] });
    serve({ cart: () => ok(cartOf([both])), addresses: () => ok({ items: [addr('addr-1', 'Dhanmondi', true)] }) });
    renderCart();
    const block = await screen.findByTestId('group-delivery-quote');
    expect(within(block).getByText(/Other options:.*Pickup/)).toBeTruthy();
    expect(within(block).queryByRole('radio')).toBeNull();
  });

  it('presents a server-returned zero charge for delivery as free, and only then', async () => {
    const free = group({}, { deliveryCharge: 0, total: 200 });
    serve({ cart: () => ok(cartOf([free], { deliveryCharge: 0, total: 200 })), addresses: () => ok({ items: [addr('addr-1', 'Dhanmondi', true)] }) });
    renderCart();
    expect(await screen.findByText('৳0 (free)')).toBeTruthy();
  });

  it('lets the customer pick a saved address and refreshes the existing cart API with that addressId', async () => {
    serve({
      cart: (id) => ok(cartOf(id === 'addr-2' ? [group({}, { addressId: 'addr-2', deliveryCharge: 100, total: 300 })] : [group()], id === 'addr-2' ? { deliveryCharge: 100, total: 300 } : {})),
      addresses: () => ok({ items: [addr('addr-1', 'Dhanmondi', true), addr('addr-2', 'Uttara')] }),
    });
    renderCart();
    const select = (await screen.findByLabelText('Choose an address')) as HTMLSelectElement;
    expect(select.value).toBe('addr-1');
    expect(within(select).getByRole('option', { name: /Dhanmondi.*\(default\)/ })).toBeTruthy();
    fireEvent.change(select, { target: { value: 'addr-2' } });
    await waitFor(() => expect(within(screen.getByTestId('group-delivery-quote')).getByText('৳100')).toBeTruthy());
    expect(calls(/\/me\/cart\?addressId=addr-2$/)).toHaveLength(1);
    expect((screen.getByLabelText('Choose an address') as HTMLSelectElement).value).toBe('addr-2');
  });

  it('hides the old quote while refreshing and shows the loading state', async () => {
    let release: (r: Response) => void = () => undefined;
    const pending = new Promise<Response>((resolve) => { release = resolve; });
    serve({
      cart: (id) => (id === 'addr-2' ? pending : ok(cartOf([group()]))),
      addresses: () => ok({ items: [addr('addr-1', 'Dhanmondi', true), addr('addr-2', 'Uttara')] }),
    });
    renderCart();
    fireEvent.change(await screen.findByLabelText('Choose an address'), { target: { value: 'addr-2' } });
    expect(await screen.findAllByText('Updating delivery quote…')).toHaveLength(1);
    expect(screen.queryByTestId('group-delivery-quote')).toBeNull();
    expect(screen.queryByText('৳260')).toBeNull();
    expect((screen.getByLabelText('Choose an address') as HTMLSelectElement).disabled).toBe(true);
    release(ok(cartOf([group({}, { addressId: 'addr-2', deliveryCharge: 80, total: 280 })], { deliveryCharge: 80, total: 280 })));
    await waitFor(() => expect(within(screen.getByTestId('group-delivery-quote')).getByText('৳80')).toBeTruthy());
  });

  it('ignores an older response that arrives after a newer one (stale protection)', async () => {
    // Two overlapping requests for the same address: first from the address change, second from a quantity change.
    const pending: ((r: Response) => void)[] = [];
    serve({
      cart: (id) => (id === 'addr-2' ? new Promise<Response>((resolve) => { pending.push(resolve); }) : ok(cartOf([group()]))),
      addresses: () => ok({ items: [addr('addr-1', 'Dhanmondi', true), addr('addr-2', 'Uttara')] }),
    });
    renderCart();
    fireEvent.change(await screen.findByLabelText('Choose an address'), { target: { value: 'addr-2' } });
    await waitFor(() => expect(pending).toHaveLength(1));

    // Items are still on screen while the quote loads; change a quantity to trigger a second request.
    const input = screen.getByDisplayValue('2');
    fireEvent.change(input, { target: { value: '3' } });
    fireEvent.blur(input);
    await waitFor(() => expect(pending).toHaveLength(2));

    const priced = (charge: number) => ok(cartOf([group({}, { addressId: 'addr-2', deliveryCharge: charge, total: 200 + charge })], { deliveryCharge: charge, total: 200 + charge }));
    pending[1](priced(70)); // newest answers first
    await waitFor(() => expect(within(screen.getByTestId('group-delivery-quote')).getByText('৳70')).toBeTruthy());
    pending[0](priced(999)); // the older request answers late
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText('৳999')).toBeNull();
    expect(within(screen.getByTestId('group-delivery-quote')).getByText('৳70')).toBeTruthy();
  });

  it('refetches the quote for the chosen address after a quantity change', async () => {
    serve({
      cart: (id) => ok(cartOf([group({}, { addressId: id ?? 'addr-1' })])),
      addresses: () => ok({ items: [addr('addr-1', 'Dhanmondi', true), addr('addr-2', 'Uttara')] }),
    });
    renderCart();
    fireEvent.change(await screen.findByLabelText('Choose an address'), { target: { value: 'addr-2' } });
    await waitFor(() => expect(calls(/\/me\/cart\?addressId=addr-2$/)).toHaveLength(1));
    await screen.findByTestId('group-delivery-quote');
    const input = screen.getByDisplayValue('2');
    fireEvent.change(input, { target: { value: '4' } });
    fireEvent.blur(input);
    await waitFor(() => expect(calls(/\/me\/cart\?addressId=addr-2$/)).toHaveLength(2));
    expect(calls(/\/me\/cart\/items\/item-1$/, 'PATCH')).toHaveLength(1);
  });

  it('refetches after removing an item and does not keep a quote for the removed cart', async () => {
    let removed = false;
    serve({
      cart: () => ok(removed ? cartOf([], { subtotal: 0, deliveryCharge: null, total: null }) : cartOf([group()])),
      addresses: () => ok({ items: [addr('addr-1', 'Dhanmondi', true)] }),
    });
    fetchMock.mockImplementationOnce(fetchMock.getMockImplementation()!);
    renderCart();
    await screen.findByTestId('group-delivery-quote');
    removed = true;
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(await screen.findByText('Your cart is empty')).toBeTruthy();
    expect(screen.queryByTestId('group-delivery-quote')).toBeNull();
  });

  it('shows an error and no quote when the refresh fails', async () => {
    serve({
      cart: (id) => (id === 'addr-2' ? fail(500) : ok(cartOf([group()]))),
      addresses: () => ok({ items: [addr('addr-1', 'Dhanmondi', true), addr('addr-2', 'Uttara')] }),
    });
    renderCart();
    fireEvent.change(await screen.findByLabelText('Choose an address'), { target: { value: 'addr-2' } });
    expect(await screen.findByText('The delivery quote could not be refreshed.')).toBeTruthy();
    expect(screen.queryByTestId('group-delivery-quote')).toBeNull();
    expect(screen.queryByText('৳260')).toBeNull();
    expect((await screen.findAllByRole('alert')).length).toBeGreaterThan(0);
  });

  it('keeps the cart usable and explains when saved addresses cannot be loaded', async () => {
    serve({ cart: () => ok(cartOf([group()])), addresses: () => fail(500) });
    renderCart();
    expect(await screen.findByText(/Could not load your saved addresses/)).toBeTruthy();
    expect(screen.getByTestId('group-delivery-quote')).toBeTruthy();
  });

  it('treats a malformed saved-address payload as a load failure instead of crashing', async () => {
    serve({ cart: () => ok(cartOf([group()])), addresses: () => ok({ groups: [] }) });
    renderCart();
    expect(await screen.findByText(/Could not load your saved addresses/)).toBeTruthy();
    expect(screen.getByTestId('group-delivery-quote')).toBeTruthy();
  });

  it('guest carts get no server quote and no address request', async () => {
    tokenStore.set(null);
    window.localStorage.setItem('smartmart_guest_cart_v1', JSON.stringify([{
      listingId: 'l1', branchId: 'b1', productId: 'p1', productName: 'Rice', productNameBn: null, shopName: 'Daily Needs', title: 'Rice', unitPrice: 90, quantity: 1,
    }]));
    fetchMock.mockImplementation(async () => fail(401));
    renderCart();
    expect(await screen.findByText(/A delivery quote needs you to sign in and choose a saved address/)).toBeTruthy();
    expect(screen.queryByTestId('group-delivery-quote')).toBeNull();
    expect(calls(/\/me\/addresses/)).toHaveLength(0);
  });

  it('does not request addresses for an empty cart', async () => {
    serve({ cart: () => ok(cartOf([], { subtotal: 0, deliveryCharge: null, total: null })) });
    renderCart();
    expect(await screen.findByText('Your cart is empty')).toBeTruthy();
    expect(calls(/\/me\/addresses/)).toHaveLength(0);
    expect(screen.queryByLabelText('Choose an address')).toBeNull();
  });

  it('renders Bangla labels', async () => {
    serve({ cart: () => ok(cartOf([group()])), addresses: () => ok({ items: [addr('addr-1', 'Dhanmondi', true)] }) });
    render(<LocaleProvider initialLocale="bn"><ShoppingCart /></LocaleProvider>);
    expect(await screen.findByText('হোম ডেলিভারি')).toBeTruthy();
    expect(screen.getByText('ডেলিভারি ঠিকানা')).toBeTruthy();
  });
});

describe('cart delivery helpers', () => {
  it('describes only the ETA fields the server returned', () => {
    expect(etaText({ estimatedMinMinutes: 30, estimatedMaxMinutes: 60 }, 'en')).toBe('About 30–60 minutes');
    expect(etaText({ estimatedMinMinutes: 45, estimatedMaxMinutes: 45 }, 'en')).toBe('About 45 minutes');
    expect(etaText({ estimatedMinMinutes: null, estimatedMaxMinutes: 90 }, 'en')).toBe('Up to 90 minutes');
    expect(etaText({ estimatedMinMinutes: 20, estimatedMaxMinutes: null }, 'en')).toBe('At least 20 minutes');
    expect(etaText({ estimatedMinMinutes: null, estimatedMaxMinutes: null }, 'en')).toBeNull();
  });

  it('classifies quotes without treating null as zero', () => {
    const base = quote();
    expect(classifyQuote(base)).toEqual({ kind: 'priced', pickup: false });
    expect(classifyQuote(quote({ selectedMethod: 'PICKUP', deliveryCharge: 0 }))).toEqual({ kind: 'priced', pickup: true });
    expect(classifyQuote(quote({ deliveryCharge: null, total: null }))).toEqual({ kind: 'unavailable' });
    expect(classifyQuote(quote({ addressId: null, selectedMethod: null, deliveryCharge: null }))).toEqual({ kind: 'no-address' });
    expect(classifyQuote(quote({ selectedMethod: null, deliveryCharge: null, zoneMatched: false }))).toEqual({ kind: 'no-zone' });
  });
});
