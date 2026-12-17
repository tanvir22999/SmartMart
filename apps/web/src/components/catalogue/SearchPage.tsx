'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { ApiError, type Locale } from '../../lib/api-client';
import {
  BrandOption,
  CategoryNode,
  Condition,
  ProductSummary,
  SearchResult,
  flattenCategories,
  getBrands,
  getCategories,
  searchProducts,
  toQuery,
} from '../../lib/catalogue';
import { useLocale } from '../i18n/LocaleProvider';
import { CatalogueShell, StatePanel, formatPrice, useTr } from './CatalogueShell';

const CONDITIONS: Condition[] = ['NEW', 'USED', 'REFURBISHED', 'OPEN_BOX'];

/** Filters live in the URL so a search can be shared and the back button works. */
export function parseFilters(params: URLSearchParams) {
  const num = (key: string) => (params.get(key) ? Number(params.get(key)) : undefined);
  const condition = params.get('condition') as Condition | null;
  const sort = params.get('sort');
  const stock = params.get('inStock');
  return {
    q: params.get('q') ?? '',
    categoryId: params.get('categoryId') ?? undefined,
    brandId: params.get('brandId') ?? undefined,
    minPrice: num('minPrice'),
    maxPrice: num('maxPrice'),
    condition: condition && CONDITIONS.includes(condition) ? condition : undefined,
    inStock: stock === 'true' ? true : stock === 'false' ? false : undefined,
    sort: (sort === 'price' || sort === 'distance' || sort === 'relevance' ? sort : undefined) as
      | 'price' | 'distance' | 'relevance' | undefined,
    lat: num('lat'),
    lng: num('lng'),
    page: num('page') ?? 1,
  };
}

function SearchContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { locale } = useLocale();
  const tr = useTr();
  const filters = parseFilters(new URLSearchParams(params.toString()));
  const [draftQ, setDraftQ] = useState(filters.q);
  const [minPriceDraft, setMinPriceDraft] = useState(filters.minPrice?.toString() ?? '');
  const [maxPriceDraft, setMaxPriceDraft] = useState(filters.maxPrice?.toString() ?? '');
  const [categories, setCategories] = useState<CategoryNode[]>([]);
  const [brands, setBrands] = useState<BrandOption[]>([]);
  const [loaded, setLoaded] = useState<{ key: string; result: SearchResult | null; error: string | null } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const key = params.toString();
  // Loading is derived: the last response belongs to an older query string.
  const loading = loaded?.key !== key;
  const result = loaded?.result ?? null;
  const error = (loaded?.key === key ? loaded.error : null) ?? actionError;

  useEffect(() => {
    getCategories(locale).then(setCategories).catch(() => setCategories([]));
  }, [locale]);

  useEffect(() => {
    let active = true;
    getBrands()
      .then((items) => active && setBrands(Array.isArray(items) ? items : []))
      .catch(() => active && setBrands([]));
    return () => { active = false; };
  }, []);

  useEffect(() => setDraftQ(filters.q), [filters.q]);
  useEffect(() => setMinPriceDraft(filters.minPrice?.toString() ?? ''), [filters.minPrice]);
  useEffect(() => setMaxPriceDraft(filters.maxPrice?.toString() ?? ''), [filters.maxPrice]);

  useEffect(() => {
    let cancelled = false;
    searchProducts(filters)
      .then((data) => !cancelled && setLoaded({ key, result: data, error: null }))
      .catch((e: unknown) => !cancelled && setLoaded({ key, result: null, error: e instanceof ApiError ? e.message : tr('Could not load products.', 'পণ্য লোড করা যায়নি।') }));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const update = (changes: Record<string, string | number | boolean | undefined>) => {
    setActionError(null);
    const next = { ...filters, page: 1, ...changes } as Record<string, string | number | boolean | undefined>;
    router.push(`/search${toQuery(next)}`);
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setLocating(false); update({ lat: pos.coords.latitude, lng: pos.coords.longitude, sort: 'distance' }); },
      () => { setLocating(false); setActionError(tr('Location permission was denied.', 'অবস্থানের অনুমতি দেওয়া হয়নি।')); },
    );
  };

  const hasLocation = filters.lat !== undefined && filters.lng !== undefined;
  const totalPages = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;
  const name = (p: ProductSummary) => (locale === 'bn' && p.nameBn ? p.nameBn : p.nameEn);
  const compareBase = hasLocation ? { lat: filters.lat, lng: filters.lng } : {};

  return (
    <div className="grid gap-6 md:grid-cols-[260px_1fr]">
      <aside className="space-y-4 rounded-2xl border border-slate-100 bg-white p-4 text-sm" aria-label={tr('Filters', 'ফিল্টার')}>
        <form
          onSubmit={(e) => { e.preventDefault(); update({ q: draftQ.trim() || undefined }); }}
          className="flex gap-2"
          role="search"
        >
          <input
            value={draftQ}
            onChange={(e) => setDraftQ(e.target.value)}
            aria-label={tr('Search products', 'পণ্য খুঁজুন')}
            placeholder={tr('Search products...', 'পণ্য খুঁজুন...')}
            className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2"
          />
          <button className="rounded-lg bg-[#102b52] px-3 py-2 font-semibold text-white">{tr('Go', 'খুঁজুন')}</button>
        </form>

        <label className="block">
          <span className="mb-1 block font-semibold">{tr('Category', 'ক্যাটাগরি')}</span>
          <select value={filters.categoryId ?? ''} onChange={(e) => update({ categoryId: e.target.value || undefined })} className="w-full rounded-lg border border-slate-200 px-2 py-2">
            <option value="">{tr('All categories', 'সব ক্যাটাগরি')}</option>
            {flattenCategories(categories).map((c) => (
              <option key={c.id} value={c.id}>{`${'— '.repeat(c.depth)}${c.name}`}</option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block font-semibold">{tr('Brand', 'ব্র্যান্ড')}</span>
          <select
            aria-label={tr('Brand', 'ব্র্যান্ড')}
            value={filters.brandId ?? ''}
            onChange={(e) => update({ brandId: e.target.value || undefined })}
            className="w-full rounded-lg border border-slate-200 px-2 py-2"
          >
            <option value="">{tr('All brands', 'সব ব্র্যান্ড')}</option>
            {brands.map((brand) => (
              <option key={brand.id} value={brand.id}>
                {locale === 'bn' && brand.nameBn ? brand.nameBn : brand.name}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1 block font-semibold">{tr('Min ৳', 'সর্বনিম্ন ৳')}</span>
            <input type="number" min={0} value={minPriceDraft} onChange={(e) => setMinPriceDraft(e.target.value)} onBlur={() => update({ minPrice: minPriceDraft ? Number(minPriceDraft) : undefined })} className="w-full rounded-lg border border-slate-200 px-2 py-2" />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold">{tr('Max ৳', 'সর্বোচ্চ ৳')}</span>
            <input type="number" min={0} value={maxPriceDraft} onChange={(e) => setMaxPriceDraft(e.target.value)} onBlur={() => update({ maxPrice: maxPriceDraft ? Number(maxPriceDraft) : undefined })} className="w-full rounded-lg border border-slate-200 px-2 py-2" />
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block font-semibold">{tr('Condition', 'অবস্থা')}</span>
          <select value={filters.condition ?? ''} onChange={(e) => update({ condition: e.target.value || undefined })} className="w-full rounded-lg border border-slate-200 px-2 py-2">
            <option value="">{tr('Any', 'যেকোনো')}</option>
            {CONDITIONS.map((c) => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block font-semibold">{tr('Stock availability', 'স্টকের অবস্থা')}</span>
          <select
            aria-label={tr('Stock availability', 'স্টকের অবস্থা')}
            value={filters.inStock === true ? 'true' : filters.inStock === false ? 'false' : ''}
            onChange={(e) => update({ inStock: e.target.value === 'true' ? true : e.target.value === 'false' ? false : undefined })}
            className="w-full rounded-lg border border-slate-200 px-2 py-2"
          >
            <option value="">{tr('Any', 'যেকোনো')}</option>
            <option value="true">{tr('In stock only', 'শুধু স্টকে আছে')}</option>
            <option value="false">{tr('Out of stock', 'স্টক নেই')}</option>
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block font-semibold">{tr('Sort by', 'সাজান')}</span>
          <select value={filters.sort ?? 'relevance'} onChange={(e) => update({ sort: e.target.value })} className="w-full rounded-lg border border-slate-200 px-2 py-2">
            <option value="relevance">{tr('Relevance', 'প্রাসঙ্গিকতা')}</option>
            <option value="price">{tr('Lowest price', 'সর্বনিম্ন দাম')}</option>
            {hasLocation && <option value="distance">{tr('Nearest', 'সবচেয়ে কাছে')}</option>}
          </select>
        </label>

        <button type="button" onClick={useMyLocation} disabled={locating} className="w-full rounded-lg border border-blue-200 px-3 py-2 font-semibold text-blue-700 disabled:opacity-50">
          📍 {locating ? tr('Locating…', 'খুঁজছি…') : hasLocation ? tr('Location set', 'অবস্থান সেট') : tr('Use my location', 'আমার অবস্থান ব্যবহার করুন')}
        </button>
        <button type="button" onClick={() => router.push('/search')} className="w-full text-xs font-semibold text-slate-500">{tr('Clear filters', 'ফিল্টার মুছুন')}</button>
      </aside>

      <section aria-live="polite">
        {loading && <StatePanel kind="loading">{tr('Loading…', 'লোড হচ্ছে…')}</StatePanel>}
        {!loading && error && <StatePanel kind="error">{error}</StatePanel>}
        {!loading && !error && result && result.items.length === 0 && (
          <StatePanel kind="empty">{tr('No products match your search.', 'আপনার অনুসন্ধানে কোনো পণ্য মেলেনি।')}</StatePanel>
        )}
        {!loading && !error && result && result.items.length > 0 && (
          <>
            <p className="mb-3 text-sm text-slate-500">{tr(`${result.total} products`, `${result.total}টি পণ্য`)}</p>
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {result.items.map((p) => (
                <li key={p.productId} className="rounded-2xl border border-slate-100 bg-white p-4">
                  <Link href={`/products/${p.productId}${toQuery(compareBase)}`} className="font-bold text-[#102b52] hover:underline">{name(p)}</Link>
                  <p className="mt-1 text-xs text-slate-500">{[p.brand, locale === 'bn' ? p.category.nameBn : p.category.nameEn].filter(Boolean).join(' · ')}</p>
                  <p className="mt-3 text-lg font-extrabold text-blue-700">
                    <span className="text-xs font-semibold text-slate-500">{tr('from ', 'শুরু ')}</span>{formatPrice(p.lowestPrice, locale)}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {tr(`${p.shopCount} shop(s)`, `${p.shopCount}টি দোকান`)}
                    {p.nearestDistanceKm !== null && ` · ${p.nearestDistanceKm} km`}
                  </p>
                  <span className={`mt-2 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${p.inStock ? 'bg-green-50 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                    {p.inStock ? tr('In stock', 'স্টকে আছে') : tr('Out of stock', 'স্টক নেই')}
                  </span>
                </li>
              ))}
            </ul>
            {totalPages > 1 && (
              <div className="mt-6 flex items-center justify-center gap-3 text-sm">
                <button disabled={filters.page <= 1} onClick={() => update({ page: filters.page - 1 })} className="rounded-lg border px-3 py-1 disabled:opacity-40">{tr('Previous', 'আগের')}</button>
                <span>{filters.page} / {totalPages}</span>
                <button disabled={filters.page >= totalPages} onClick={() => update({ page: filters.page + 1 })} className="rounded-lg border px-3 py-1 disabled:opacity-40">{tr('Next', 'পরের')}</button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

export function SearchPage({ initialLocale }: { initialLocale?: Locale }) {
  return (
    <CatalogueShell initialLocale={initialLocale}>
      <React.Suspense fallback={null}>
        <SearchContent />
      </React.Suspense>
    </CatalogueShell>
  );
}
