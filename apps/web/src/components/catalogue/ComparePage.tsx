'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { ApiError, type Locale } from '../../lib/api-client';
import { Offer, compareListings } from '../../lib/catalogue';
import { useLocale } from '../i18n/LocaleProvider';
import { CatalogueShell, StatePanel, formatPrice, useTr } from './CatalogueShell';
import { OfferLabels } from './ProductPage';

function CompareContent() {
  const params = useSearchParams();
  const { locale } = useLocale();
  const tr = useTr();
  const ids = (params.get('ids') ?? '').split(',').filter(Boolean);
  const lat = params.get('lat') ? Number(params.get('lat')) : undefined;
  const lng = params.get('lng') ? Number(params.get('lng')) : undefined;
  const idsKey = ids.join(',');
  const key = `${idsKey}|${lat}|${lng}`;
  const invalid = ids.length < 2 || ids.length > 4;
  const [data, setData] = useState<{ key: string; items: Offer[] | null; different: boolean; error: string | null } | null>(null);
  const current = data?.key === key ? data : null;
  const items = current?.items ?? null;
  const different = current?.different ?? false;
  const error = invalid ? tr('Choose 2 to 4 offers to compare.', 'তুলনার জন্য ২ থেকে ৪টি অফার বাছুন।') : (current?.error ?? null);

  useEffect(() => {
    if (invalid) return;
    let cancelled = false;
    compareListings(ids, lat !== undefined && lng !== undefined ? { lat, lng } : undefined)
      .then((r) => { if (!cancelled) setData({ key, items: r.items, different: r.differentProducts, error: null }); })
      .catch((e: unknown) => !cancelled && setData({ key, items: null, different: false, error: e instanceof ApiError ? e.message : tr('Could not compare.', 'তুলনা করা যায়নি।') }));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey, lat, lng]);

  if (error) return <StatePanel kind="error">{error}</StatePanel>;
  if (!items) return <StatePanel kind="loading">{tr('Loading…', 'লোড হচ্ছে…')}</StatePanel>;

  const rows: [string, (o: Offer) => React.ReactNode][] = [
    [tr('Product', 'পণ্য'), (o) => (locale === 'bn' && o.productName.nameBn ? o.productName.nameBn : o.productName.nameEn)],
    [tr('Shop', 'দোকান'), (o) => o.shop.name],
    [tr('Price', 'দাম'), (o) => formatPrice(o.price, locale)],
    [tr('Total', 'মোট'), (o) => o.total === null ? tr('Delivery charge unavailable', 'ডেলিভারি চার্জ জানা নেই') : formatPrice(o.total, locale)],
    [tr('Condition', 'অবস্থা'), (o) => o.condition.replace('_', ' ')],
    [tr('Stock', 'স্টক'), (o) => (o.inStock ? tr('In stock', 'স্টকে আছে') : tr('Out of stock', 'স্টক নেই'))],
    [tr('Distance', 'দূরত্ব'), (o) => (o.branch?.distanceKm != null ? `${o.branch.distanceKm} km` : tr('Not available', 'পাওয়া যায়নি'))],
    [tr('Warranty', 'ওয়ারেন্টি'), (o) => o.warranty || tr('Not stated', 'উল্লেখ নেই')],
    [tr('Returns', 'ফেরত'), (o) => (o.returnDays ? tr(`${o.returnDays} days`, `${o.returnDays} দিন`) : tr('Not stated', 'উল্লেখ নেই'))],
    [tr('Highlights', 'বিশেষত্ব'), (o) => <OfferLabels labels={o.labels} />],
  ];

  return (
    <div>
      <Link href="/search" className="text-sm font-semibold text-blue-700">← {tr('Back to products', 'পণ্যে ফিরুন')}</Link>
      <h1 className="mt-2 text-2xl font-extrabold text-[#102b52]">{tr('Compare offers', 'অফার তুলনা')}</h1>
      {different && (
        <p role="note" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {tr('These offers are for different products, so prices may not be like for like.', 'এই অফারগুলো আলাদা পণ্যের, তাই দামের সরাসরি তুলনা নাও হতে পারে।')}
        </p>
      )}
      <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-100 bg-white">
        <table className="w-full min-w-[520px] text-left text-sm">
          <caption className="sr-only">{tr('Side-by-side comparison of selected shop offers', 'নির্বাচিত দোকানের অফারের পাশাপাশি তুলনা')}</caption>
          <tbody>
            {rows.map(([label, render]) => (
              <tr key={label} className="border-b border-slate-50 last:border-0">
                <th scope="row" className="w-32 bg-slate-50 px-3 py-2 font-semibold text-slate-600">{label}</th>
                {items.map((o) => <td key={o.listingId} className="px-3 py-2">{render(o)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ComparePage({ initialLocale }: { initialLocale?: Locale }) {
  return (
    <CatalogueShell initialLocale={initialLocale}>
      <React.Suspense fallback={null}>
        <CompareContent />
      </React.Suspense>
    </CatalogueShell>
  );
}
