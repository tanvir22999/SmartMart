'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { ApiError, type Locale } from '../../lib/api-client';
import { addOfferToCart } from '../../lib/cart';
import { Condition, Offer, OfferLabel, ProductDetail, getOffers, getProduct, normalizeListingMedia, toQuery } from '../../lib/catalogue';
import { useLocale } from '../i18n/LocaleProvider';
import { CatalogueShell, StatePanel, formatPrice, useTr } from './CatalogueShell';

export function OfferLabels({ labels }: { labels: OfferLabel[] }) {
  const tr = useTr();
  const text: Record<OfferLabel, string> = {
    CHEAPEST: tr('Cheapest', 'সবচেয়ে সস্তা'),
    LOWEST_TOTAL: tr('Lowest total', 'মোট সবচেয়ে কম'),
    NEAREST: tr('Nearest', 'সবচেয়ে কাছে'),
    BEST_RATED: tr('Best rated', 'সেরা রেটিং'),
  };
  return (
    <>
      {labels.map((l) => (
        <span key={l} className="mr-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">{text[l]}</span>
      ))}
    </>
  );
}

export function formatAttributeValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (Array.isArray(value)) return value.map(formatAttributeValue).join(', ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function ProductContent({ id }: { id: string }) {
  const params = useSearchParams();
  const { locale } = useLocale();
  const tr = useTr();
  const lat = params.get('lat') ? Number(params.get('lat')) : undefined;
  const lng = params.get('lng') ? Number(params.get('lng')) : undefined;
  const loc = lat !== undefined && lng !== undefined ? { lat, lng } : undefined;
  const [sort, setSort] = useState<'price' | 'distance' | 'balanced'>('price');
  const [priceInput, setPriceInput] = useState('');
  const [distanceInput, setDistanceInput] = useState('');
  const [limits, setLimits] = useState<{ maxPrice?: number; maxDistanceKm?: number }>({});
  const [data, setData] = useState<{ key: string; product: ProductDetail | null; offers: Offer[] | null; error: string | null; message: string | null } | null>(null);
  const key = `${id}|${lat}|${lng}|${sort}|${limits.maxPrice ?? ''}|${limits.maxDistanceKm ?? ''}`;
  const current = data?.key === key ? data : null;
  const product = current?.product ?? null;
  const offers = current?.offers ?? null;
  const error = current?.error ?? null;
  const availabilityMessage = current?.message ?? null;
  const [selected, setSelected] = useState<string[]>([]);
  const [variantId, setVariantId] = useState('');
  const [addingListingId, setAddingListingId] = useState<string | null>(null);
  const [cartFeedback, setCartFeedback] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    Promise.all([getProduct(id), getOffers(id, loc, sort, 10, limits)])
      .then(([p, o]) => { if (!cancelled) setData({ key, product: p, offers: o.items, error: null, message: o.message ?? null }); })
      .catch((e: unknown) => {
        if (cancelled) return;
        setData({ key, product: null, offers: null, message: null, error: e instanceof ApiError && e.status === 404 ? tr('This product was not found.', 'পণ্যটি পাওয়া যায়নি।') : tr('Could not load the product.', 'পণ্য লোড করা যায়নি।') });
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, lat, lng, sort, limits.maxPrice, limits.maxDistanceKm]);

  if (error) return <StatePanel kind="error">{error}</StatePanel>;
  if (!product || !offers) return <StatePanel kind="loading">{tr('Loading…', 'লোড হচ্ছে…')}</StatePanel>;

  const conditionText: Record<Condition, string> = {
    NEW: tr('New', 'নতুন'),
    USED: tr('Used', 'ব্যবহৃত'),
    REFURBISHED: tr('Refurbished', 'রিফার্বিশড'),
    OPEN_BOX: tr('Open box', 'ওপেন বক্স'),
  };
  const specs = Object.entries(product.attributes ?? {});
  const shownOffers = variantId ? offers.filter((o) => o.variantId === variantId) : offers;

  const toggle = (listingId: string) =>
    setSelected((cur) => (cur.includes(listingId) ? cur.filter((x) => x !== listingId) : cur.length < 4 ? [...cur, listingId] : cur));

  return (
    <div>
      <Link href="/search" className="text-sm font-semibold text-blue-700">← {tr('Back to products', 'পণ্যে ফিরুন')}</Link>
      <h1 className="mt-2 text-2xl font-extrabold text-[#102b52]">{locale === 'bn' && product.nameBn ? product.nameBn : product.nameEn}</h1>
      <p className="text-sm text-slate-500">{[product.brand?.name, locale === 'bn' ? product.category.nameBn : product.category.nameEn, product.model].filter(Boolean).join(' · ')}</p>
      {product.description && <p className="mt-3 max-w-2xl text-sm text-slate-700">{product.description}</p>}

      {specs.length > 0 && (
        <section className="mt-4" aria-label={tr('Specifications', 'বৈশিষ্ট্য')}>
          <h2 className="text-lg font-bold">{tr('Specifications', 'বৈশিষ্ট্য')}</h2>
          <dl className="mt-2 grid max-w-2xl grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-x-4 gap-y-1 text-sm">
            {specs.map(([name, value]) => (
              <React.Fragment key={name}>
                <dt className="text-slate-500">{name}</dt>
                <dd className="text-slate-800">{formatAttributeValue(value)}</dd>
              </React.Fragment>
            ))}
          </dl>
        </section>
      )}

      {product.variants.length > 1 && (
        <label className="mt-4 block text-sm text-slate-600">{tr('Variant', 'ভ্যারিয়েন্ট')}
          <select className="ml-2 rounded-lg border px-2 py-1.5" value={variantId} onChange={(event) => setVariantId(event.target.value)}>
            <option value="">{tr('All variants', 'সব ভ্যারিয়েন্ট')}</option>
            {product.variants.map((v) => (
              <option key={v.id} value={v.id}>
                {Object.keys(v.attributes ?? {}).length > 0
                  ? Object.entries(v.attributes).map(([k, val]) => `${k}: ${formatAttributeValue(val)}`).join(', ')
                  : v.variantKey}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{tr('Where to buy', 'কোথায় কিনবেন')}</h2>
        <label className="text-sm text-slate-600">{tr('Sort offers', 'অফার সাজান')}
          <select className="ml-2 rounded-lg border px-2 py-1.5" value={sort} onChange={(event) => setSort(event.target.value as 'price' | 'distance' | 'balanced')}>
            <option value="price">{tr('Lowest price', 'কম দাম')}</option>
            <option value="distance" disabled={!loc}>{tr('Nearest', 'কাছের')}</option>
            <option value="balanced" disabled={!loc}>{tr('Price + distance (৳10/km)', 'দাম + দূরত্ব (৳১০/কিমি)')}</option>
          </select>
        </label>
        {selected.length >= 2 && (
          <Link href={`/compare${toQuery({ ids: selected.join(','), ...loc })}`} className="rounded-lg bg-[#102b52] px-4 py-2 text-sm font-semibold text-white">
            {tr(`Compare ${selected.length}`, `${selected.length}টি তুলনা করুন`)}
          </Link>
        )}
      </div>

      <form className="mt-3 flex flex-wrap items-end gap-2 rounded-xl border bg-white p-3" onSubmit={(event) => { event.preventDefault(); setLimits({ maxPrice: priceInput ? Number(priceInput) : undefined, maxDistanceKm: distanceInput ? Number(distanceInput) : undefined }); }}>
        <label className="text-xs text-slate-600">{tr('Maximum price (৳)', 'সর্বোচ্চ দাম (৳)')}<input className="mt-1 block w-32 rounded-lg border p-2 text-sm" type="number" min="0" value={priceInput} onChange={(event) => setPriceInput(event.target.value)} /></label>
        <label className="text-xs text-slate-600">{tr('Maximum distance (km)', 'সর্বোচ্চ দূরত্ব (কিমি)')}<input className="mt-1 block w-32 rounded-lg border p-2 text-sm" type="number" min="0.1" max="500" step="0.1" disabled={!loc} value={distanceInput} onChange={(event) => setDistanceInput(event.target.value)} /></label>
        <button className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white" type="submit">{tr('Apply limits', 'সীমা প্রয়োগ')}</button>
        <button className="rounded-lg border px-3 py-2 text-sm" type="button" onClick={() => { setPriceInput(''); setDistanceInput(''); setLimits({}); }}>{tr('Clear', 'মুছুন')}</button>
      </form>
      {availabilityMessage && <p role="status" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{availabilityMessage}</p>}
      {shownOffers.length === 0 ? (
        <div className="mt-3"><StatePanel kind="empty">{variantId && offers.length > 0 ? tr('No shop is selling this variant right now.', 'এখন কোনো দোকান এই ভ্যারিয়েন্ট বিক্রি করছে না।') : tr('No shop is selling this right now.', 'এখন কোনো দোকান এটি বিক্রি করছে না।')}</StatePanel></div>
      ) : (
        <ul className="mt-3 space-y-3">
          {shownOffers.map((o) => (
            <li key={o.listingId} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-4">
              <div className="min-w-0 flex-1">
                {normalizeListingMedia(o.media).filter((item) => item.type === 'IMAGE' && item.url).length > 0 && (
                  <div className="mb-3 flex flex-wrap gap-2" aria-label={tr('Seller product photos', 'বিক্রেতার পণ্যের ছবি')}>
                    {normalizeListingMedia(o.media).filter((item) => item.type === 'IMAGE' && item.url).map((item) => (
                      <a key={item.id} href={item.url ?? '#'} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg border border-slate-100">
                        <Image src={item.url!} alt={item.altText} width={128} height={112} unoptimized className="h-24 w-28 object-cover transition hover:scale-105" />
                      </a>
                    ))}
                  </div>
                )}
                {normalizeListingMedia(o.media).filter((item) => item.type === 'VIDEO_LINK' && item.videoUrl).map((item) => (
                  <a key={item.id} href={item.videoUrl!} target="_blank" rel="noreferrer" className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 underline">
                    <span aria-hidden="true">▶</span>{item.altText}
                  </a>
                ))}
                <p className="font-bold text-[#102b52]">{o.shop.name}</p>
                <p className="text-xs text-slate-500">
                  {o.branch ? `${o.branch.area}, ${o.branch.district}` : ''}
                  {o.branch?.distanceKm != null && ` · ${o.branch.distanceKm} km`} · {conditionText[o.condition] ?? o.condition}
                </p>
                <div className="mt-1"><OfferLabels labels={o.labels} /></div>
                <p className="mt-1 text-xs text-slate-500">{tr('Warranty', 'ওয়ারেন্টি')}: {o.warranty ? o.warranty : tr('Not stated', 'উল্লেখ নেই')}</p>
                <p className="text-xs text-slate-500">
                  {tr('Returns', 'ফেরত')}: {o.returnDays ? tr(`${o.returnDays} days`, `${o.returnDays} দিন`) : tr('Not stated', 'উল্লেখ নেই')}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xl font-extrabold text-blue-700">{formatPrice(o.price, locale)}</p>
                {o.discountPercent > 0 && <p className="text-xs text-slate-400 line-through">{formatPrice(o.regularPrice, locale)}</p>}
                <p className={`text-xs font-semibold ${o.inStock ? 'text-green-700' : 'text-slate-500'}`}>{o.inStock ? tr('In stock', 'স্টকে আছে') : tr('Out of stock', 'স্টক নেই')}</p>
                <label className="mt-2 flex items-center justify-end gap-1 text-xs">
                  <input type="checkbox" checked={selected.includes(o.listingId)} onChange={() => toggle(o.listingId)} />
                  {tr('Compare', 'তুলনা')}
                </label>
                <button
                  type="button"
                  disabled={!o.inStock || !o.branch || addingListingId === o.listingId}
                  onClick={async () => {
                    if (!o.branch) return;
                    setAddingListingId(o.listingId);
                    setCartFeedback((current) => ({ ...current, [o.listingId]: '' }));
                    try {
                      const result = await addOfferToCart({
                        listingId: o.listingId,
                        branchId: o.branch.id,
                        productId: o.productId,
                        productName: o.productName.nameEn,
                        productNameBn: o.productName.nameBn,
                        shopName: o.shop.name,
                        title: o.title,
                        unitPrice: o.price,
                      });
                      setCartFeedback((current) => ({
                        ...current,
                        [o.listingId]: result.guest
                          ? tr('Added to guest cart', 'অতিথি কার্টে যোগ হয়েছে')
                          : tr('Added to cart', 'কার্টে যোগ হয়েছে'),
                      }));
                    } catch (err) {
                      setCartFeedback((current) => ({
                        ...current,
                        [o.listingId]: err instanceof ApiError ? err.message : tr('Could not add to cart', 'কার্টে যোগ করা যায়নি'),
                      }));
                    } finally {
                      setAddingListingId(null);
                    }
                  }}
                  className="mt-2 min-h-10 rounded-lg bg-brand-action px-3 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {addingListingId === o.listingId ? tr('Adding…', 'যোগ হচ্ছে…') : tr('Add to cart', 'কার্টে যোগ করুন')}
                </button>
                {cartFeedback[o.listingId] && <p role="status" className="mt-1 text-xs text-muted">{cartFeedback[o.listingId]}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ProductPage({ id, initialLocale }: { id: string; initialLocale?: Locale }) {
  return (
    <CatalogueShell initialLocale={initialLocale}>
      <React.Suspense fallback={null}>
        <ProductContent id={id} />
      </React.Suspense>
    </CatalogueShell>
  );
}
