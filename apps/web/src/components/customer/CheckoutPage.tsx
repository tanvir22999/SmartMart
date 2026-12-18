'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError, apiRequest } from '../../lib/api-client';
import type { CartView } from '../../lib/cart';
import { useLocale } from '../i18n/LocaleProvider';

type DeliveryMethod = 'HOME_DELIVERY' | 'PICKUP' | 'LOCAL_DELIVERY' | 'COURIER';
type Address = { id: string; label: string | null; recipient: string; phone: string; district: string; area: string; line: string; isDefault: boolean };
type OrderResult = { order: { id: string; grandTotal: string | number }; replayed: boolean };
type OrderQuote = { subtotal: string; deliveryFee: string; grandTotal: string; branches: Array<{ branchId: string; method: DeliveryMethod; subtotal: string; deliveryFee: string; total: string; estimatedMinMinutes: number | null; estimatedMaxMinutes: number | null }> };
const methodLabels: Record<DeliveryMethod, [string, string]> = {
  HOME_DELIVERY: ['হোম ডেলিভারি', 'Home delivery'],
  PICKUP: ['শপ থেকে সংগ্রহ', 'Pickup'],
  LOCAL_DELIVERY: ['লোকাল ডেলিভারি', 'Local delivery'],
  COURIER: ['কুরিয়ার', 'Courier'],
};

export function CheckoutPage() {
  const router = useRouter();
  const { locale } = useLocale();
  const bn = locale === 'bn';
  const t = useCallback((bangla: string, english: string) => bn ? bangla : english, [bn]);
  const [cart, setCart] = useState<CartView | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressId, setAddressId] = useState('');
  const [methods, setMethods] = useState<Record<string, DeliveryMethod>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [quote, setQuote] = useState<OrderQuote | null>(null);

  const branches = useMemo(() => {
    const map = new Map<string, { id: string; name: string; methods: DeliveryMethod[]; deliveryAvailable: boolean }>();
    for (const group of cart?.groups ?? []) for (const item of group.items) {
      map.set(item.branch.id, {
        id: item.branch.id,
        name: item.branch.name,
        methods: item.branch.deliveryMethods,
        deliveryAvailable: item.branch.deliveryAvailable,
      });
    }
    return [...map.values()];
  }, [cart]);
  const needsAddress = branches.some((branch) => methods[branch.id] && methods[branch.id] !== 'PICKUP');

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<CartView>('/me/cart'),
      apiRequest<{ items: Address[] }>('/me/addresses'),
    ]).then(([nextCart, nextAddresses]) => {
      if (!active) return;
      setCart(nextCart);
      setAddresses(nextAddresses.items);
      const defaults = Object.fromEntries(nextCart.groups.flatMap(group => group.items.map(item => {
        const available = item.branch.deliveryMethods;
        const selected: DeliveryMethod = available.includes('HOME_DELIVERY') ? 'HOME_DELIVERY'
          : available.includes('LOCAL_DELIVERY') ? 'LOCAL_DELIVERY'
          : available.includes('COURIER') ? 'COURIER' : 'PICKUP';
        return [item.branch.id, selected];
      })));
      setMethods(defaults);
      setAddressId(nextAddresses.items.find((address) => address.isDefault)?.id ?? nextAddresses.items[0]?.id ?? '');
    }).catch((err) => {
      if (active) setError(err instanceof ApiError ? err.message : t('চেকআউট লোড করা যায়নি।', 'Could not load checkout.'));
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [t]);

  const checkoutPayload = () => {
    const key = idempotencyKey || crypto.randomUUID();
    if (!idempotencyKey) setIdempotencyKey(key);
    return {
      idempotencyKey: key,
      ...(needsAddress ? { addressId } : {}),
      deliveries: branches.map((branch) => ({ branchId: branch.id, method: methods[branch.id] })),
    };
  };

  const reviewTotal = async () => {
    if (!cart?.itemCount) return;
    if (needsAddress && !addressId) {
      setError(t('ডেলিভারি ঠিকানা নির্বাচন করুন।', 'Choose a delivery address.'));
      return;
    }
    if (branches.some((branch) => !methods[branch.id])) {
      setError(t('প্রতিটি শাখার জন্য ডেলিভারি পদ্ধতি নির্বাচন করুন।', 'Choose a delivery method for every branch.'));
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const result = await apiRequest<{ requiresConfirmation: true; quote: OrderQuote } | OrderResult>('/me/orders', {
        method: 'POST', body: checkoutPayload(),
      });
      if ('order' in result) router.push(`/account/orders/${result.order.id}`);
      else setQuote(result.quote);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('চূড়ান্ত মূল্য হিসাব করা যায়নি।', 'Could not calculate the final total.'));
    } finally { setSubmitting(false); }
  };

  const placeOrder = async () => {
    if (!quote) return;
    setSubmitting(true);
    setError('');
    try {
      const result = await apiRequest<OrderResult>('/me/orders', {
        method: 'POST',
        body: { ...checkoutPayload(), confirmGrandTotal: quote.grandTotal },
      });
      router.push(`/account/orders/${result.order.id}`);
    } catch (err) {
      setQuote(null);
      setError(err instanceof ApiError ? err.message : t('অর্ডার সম্পন্ন করা যায়নি। নতুন মূল্য যাচাই করে আবার চেষ্টা করুন।', 'Could not place the order. Review the latest total and try again.'));
    } finally { setSubmitting(false); }
  };

  if (loading) return <section className="mx-auto max-w-3xl p-6" aria-busy="true">{t('চেকআউট লোড হচ্ছে…', 'Loading checkout…')}</section>;
  if (!cart?.itemCount) return <section className="mx-auto max-w-3xl space-y-3 p-6"><h1 className="text-2xl font-bold">{t('কার্ট খালি', 'Your cart is empty')}</h1><a className="text-teal-700 underline" href="/cart">{t('কার্টে ফিরে যান', 'Return to cart')}</a></section>;

  return (
    <section className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <header><h1 className="text-2xl font-bold">{t('চেকআউট', 'Checkout')}</h1><p className="mt-1 text-sm text-muted">{t('প্রতিটি শাখার ডেলিভারি পদ্ধতি নির্বাচন করুন। চূড়ান্ত চার্জ সার্ভার যাচাই করবে।', 'Choose a delivery method for each branch. The server validates the final delivery charge.')}</p></header>
      {error && <p role="alert" className="rounded-xl border border-red-300 p-3 text-sm text-red-800">{error}</p>}
      {needsAddress && <section className="space-y-2 rounded-2xl border border-border p-4">
        <h2 className="font-semibold">{t('ডেলিভারি ঠিকানা', 'Delivery address')}</h2>
        {addresses.length ? <select className="min-h-11 w-full rounded-lg border border-border bg-white px-3" value={addressId} onChange={(event) => { setAddressId(event.target.value); setQuote(null); }}>
          <option value="">{t('ঠিকানা নির্বাচন করুন', 'Select an address')}</option>
          {addresses.map((address) => <option key={address.id} value={address.id}>{address.label || address.recipient} — {address.area}, {address.district} ({address.phone})</option>)}
        </select> : <p className="text-sm text-muted">{t('আগে একটি ঠিকানা যোগ করুন।', 'Add a delivery address first.')} <a className="text-teal-700 underline" href="/account/addresses">{t('ঠিকানা যোগ করুন', 'Add address')}</a></p>}
      </section>}
      <section className="space-y-3">
        <h2 className="font-semibold">{t('শাখাভিত্তিক ডেলিভারি', 'Delivery by branch')}</h2>
        {branches.map((branch) => <article key={branch.id} className="rounded-2xl border border-border p-4">
          <h3 className="font-semibold">{branch.name}</h3>
          <select className="mt-3 min-h-11 w-full rounded-lg border border-border bg-white px-3" value={methods[branch.id] ?? ''} onChange={(event) => { setMethods((current) => ({ ...current, [branch.id]: event.target.value as DeliveryMethod })); setQuote(null); }}>
            <option value="">{t('পদ্ধতি নির্বাচন করুন', 'Select method')}</option>
            {branch.methods.map((method) => <option key={method} value={method}>{methodLabels[method][bn ? 0 : 1]}</option>)}
          </select>
          {!branch.methods.length && <p className="mt-2 text-sm text-red-700">{t('এই শাখায় ডেলিভারি পদ্ধতি কনফিগার করা নেই।', 'No delivery methods are configured for this branch.')}</p>}
        </article>)}
      </section>
      <section className="rounded-2xl border border-border p-4">
        <h2 className="font-semibold">{t('অর্ডার সারাংশ', 'Order summary')}</h2>
        <div className="mt-3 flex justify-between text-sm"><span>{t('পণ্যের উপমোট', 'Items subtotal')}</span><strong>৳{cart.subtotal.toFixed(2)}</strong></div>
        {quote ? <><div className="mt-2 flex justify-between text-sm"><span>{t('ডেলিভারি চার্জ', 'Delivery fee')}</span><strong>৳{quote.deliveryFee}</strong></div><div className="mt-3 flex justify-between border-t border-border pt-3 text-lg font-bold"><span>{t('চূড়ান্ত সর্বমোট', 'Final total')}</span><strong>৳{quote.grandTotal}</strong></div><p className="mt-2 text-xs text-muted">{t('এই মূল্য সার্ভার যাচাই করেছে। নিশ্চিত করলে অর্ডার তৈরি ও স্টক কমিট হবে।', 'This total was verified by the server. Confirming creates the order and commits stock.')}</p></> : <p className="mt-2 text-xs text-muted">{t('অর্ডারের আগে সার্ভার থেকে ডেলিভারি চার্জ ও চূড়ান্ত মোট যাচাই করুন।', 'Review delivery fees and the final total from the server before placing the order.')}</p>}
        <div className="mt-4 flex justify-between border-t border-border pt-3 text-sm"><span>{t('পেমেন্ট পদ্ধতি', 'Payment method')}</span><strong>{t('ক্যাশ অন ডেলিভারি (COD)', 'Cash on delivery (COD)')}</strong></div>
      </section>
      <button type="button" disabled={submitting || (needsAddress && !addressId) || branches.some((branch) => !branch.methods.length)} onClick={() => void (quote ? placeOrder() : reviewTotal())} className="min-h-12 w-full rounded-xl bg-teal-700 px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
        {submitting ? t('অপেক্ষা করুন…', 'Please wait…') : quote ? t('মূল্য নিশ্চিত করে অর্ডার করুন', 'Confirm total and place order') : t('চূড়ান্ত মূল্য দেখুন', 'Review final total')}
      </button>
    </section>
  );
}
