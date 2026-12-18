'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ApiError, apiRequest } from '../../lib/api-client';
import { useLocale } from '../i18n/LocaleProvider';

type OrderItem = { id: string; productNameSnapshot: string; listingTitleSnapshot: string; skuSnapshot: string; unitPrice: string | number; quantity: string | number; lineTotal: string | number };
type SellerOrder = { id: string; status: string; deliveryMethod: string; subtotal: string | number; deliveryFee: string | number; total: string | number; recipientSnapshot: string | null; phoneSnapshot: string | null; districtSnapshot: string | null; areaSnapshot: string | null; addressLineSnapshot: string | null; items: OrderItem[] };
type CustomerOrder = { id: string; status: string; paymentMethod: string; paymentStatus: string; subtotal: string | number; deliveryFee: string | number; grandTotal: string | number; createdAt: string; sellerOrders: SellerOrder[] };
type HistoryResponse = { items: CustomerOrder[]; page: number; limit: number; total: number; hasMore: boolean };

const price = (value: string | number) => Number(value).toLocaleString('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const statusText = (status: string, bn: boolean) => {
  const labels: Record<string, [string, string]> = {
    PLACED: ['অর্ডার করা হয়েছে', 'Placed'], CONFIRMED: ['নিশ্চিত', 'Confirmed'],
    ACCEPTED: ['বিক্রেতা গ্রহণ করেছেন', 'Accepted'], PROCESSING: ['প্রস্তুত হচ্ছে', 'Processing'],
    READY_FOR_DELIVERY: ['ডেলিভারির জন্য প্রস্তুত', 'Ready for delivery'],
    OUT_FOR_DELIVERY: ['ডেলিভারির পথে', 'Out for delivery'], DELIVERED: ['ডেলিভারি সম্পন্ন', 'Delivered'],
    CANCELLED: ['বাতিল', 'Cancelled'], REJECTED: ['বিক্রেতা গ্রহণ করেননি', 'Rejected'],
  };
  return labels[status]?.[bn ? 0 : 1] ?? status;
};

export function CustomerOrders({ orderId }: { orderId?: string }) {
  const { locale } = useLocale();
  const bn = locale === 'bn';
  const t = useCallback((bangla: string, english: string) => bn ? bangla : english, [bn]);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const request = orderId
      ? apiRequest<CustomerOrder>(`/me/orders/${orderId}`)
      : apiRequest<HistoryResponse>('/me/orders');
    request.then((result) => {
      if (!active) return;
      if (orderId) setOrder(result as CustomerOrder);
      else setOrders((result as HistoryResponse).items);
    }).catch((err) => {
      if (active) setError(err instanceof ApiError ? err.message : t('অর্ডার লোড করা যায়নি।', 'Could not load orders.'));
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [orderId, t]);

  if (loading) return <section className="mx-auto max-w-5xl p-6" aria-busy="true">{t('অর্ডার লোড হচ্ছে…', 'Loading orders…')}</section>;
  if (error) return <section className="mx-auto max-w-5xl p-6"><p role="alert" className="rounded-xl border border-red-300 p-3 text-red-800">{error}</p></section>;

  if (orderId) return order ? (
    <section className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <Link href="/account/orders" className="text-sm text-teal-700 underline">{t('সব অর্ডার', 'All orders')}</Link>
      <header className="rounded-2xl border border-border p-5">
        <h1 className="text-2xl font-bold">{t('অর্ডারের বিবরণ', 'Order details')}</h1>
        <p className="mt-2 break-all text-xs text-muted">{order.id}</p>
        <p className="mt-2 text-sm">{statusText(order.status, bn)} · {t('ক্যাশ অন ডেলিভারি', 'Cash on delivery')}</p>
      </header>
      {order.sellerOrders.map((sellerOrder) => <article key={sellerOrder.id} className="space-y-3 rounded-2xl border border-border p-5">
        <div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold">{t('শাখার অর্ডার', 'Branch order')}</h2><span className="text-sm">{statusText(sellerOrder.status, bn)}</span></div>
        <p className="text-sm text-muted">{sellerOrder.deliveryMethod} · {sellerOrder.areaSnapshot ?? t('শপ থেকে সংগ্রহ', 'Pickup')}</p>
        {sellerOrder.items.map((item) => <div key={item.id} className="flex justify-between gap-3 border-t border-border pt-3 text-sm"><div><p className="font-medium">{item.listingTitleSnapshot}</p><p className="text-xs text-muted">{item.productNameSnapshot} · {item.quantity} × ৳{price(item.unitPrice)}</p></div><strong>৳{price(item.lineTotal)}</strong></div>)}
        {sellerOrder.addressLineSnapshot && <p className="text-xs text-muted">{sellerOrder.recipientSnapshot} · {sellerOrder.phoneSnapshot} · {sellerOrder.addressLineSnapshot}, {sellerOrder.areaSnapshot}, {sellerOrder.districtSnapshot}</p>}
        <div className="flex justify-between border-t border-border pt-3 text-sm"><span>{t('ডেলিভারি চার্জ', 'Delivery fee')}</span><strong>৳{price(sellerOrder.deliveryFee)}</strong></div>
        <div className="flex justify-between text-sm"><span>{t('শাখার মোট', 'Branch total')}</span><strong>৳{price(sellerOrder.total)}</strong></div>
      </article>)}
      <div className="rounded-2xl border border-border p-5">
        <div className="flex justify-between text-sm"><span>{t('পণ্যের উপমোট', 'Items subtotal')}</span><strong>৳{price(order.subtotal)}</strong></div>
        <div className="mt-2 flex justify-between text-sm"><span>{t('মোট ডেলিভারি চার্জ', 'Total delivery fees')}</span><strong>৳{price(order.deliveryFee)}</strong></div>
        <div className="mt-3 flex justify-between border-t border-border pt-3 text-lg font-bold"><span>{t('সর্বমোট', 'Grand total')}</span><strong>৳{price(order.grandTotal)}</strong></div>
      </div>
    </section>
  ) : null;

  return (
    <section className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <header><h1 className="text-2xl font-bold">{t('আপনার অর্ডারসমূহ', 'Your orders')}</h1><p className="mt-1 text-sm text-muted">{t('আপনার কেনাকাটার ইতিহাস ও অর্ডারের অবস্থা।', 'Your purchase history and order status.')}</p></header>
      {!orders.length ? <div className="rounded-2xl border border-dashed p-8 text-center"><p>{t('এখনো কোনো অর্ডার নেই।', 'You have no orders yet.')}</p><Link href="/search" className="mt-3 inline-block text-teal-700 underline">{t('কেনাকাটা শুরু করুন', 'Start shopping')}</Link></div> : orders.map((item) => <Link key={item.id} href={`/account/orders/${item.id}`} className="block rounded-2xl border border-border p-5 transition hover:border-teal-600">
        <div className="flex flex-wrap justify-between gap-2"><strong>{t('অর্ডার', 'Order')} · {item.id.slice(0, 8).toUpperCase()}</strong><span className="text-sm">{statusText(item.status, bn)}</span></div>
        <p className="mt-2 text-xs text-muted">{new Date(item.createdAt).toLocaleString(bn ? 'bn-BD' : 'en-BD')}</p>
        <div className="mt-3 flex justify-between text-sm"><span>{item.sellerOrders.length} {t('টি শাখা', 'branch order(s)')}</span><strong>৳{price(item.grandTotal)}</strong></div>
      </Link>)}
    </section>
  );
}
