'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { useEffect, useRef, useState } from 'react';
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
  // Malformed numbers in a shared or edited URL are ignored rather than sent to the API as NaN.
  const num = (key: string) => {
    const raw = params.get(key);
    if (!raw) return undefined;
    const value = Number(raw);
    return Number.isFinite(value) ? value : undefined;
  };
  const price = (key: string) => {
    const value = num(key);
    return value !== undefined && value >= 0 ? value : undefined;
  };
  const pageValue = num('page');
  const condition = params.get('condition') as Condition | null;
  const sort = params.get('sort');
  const stock = params.get('inStock');
  return {
    q: params.get('q') ?? '',
    categoryId: params.get('categoryId') ?? undefined,
    brandId: params.get('brandId') ?? undefined,
    minPrice: price('minPrice'),
    maxPrice: price('maxPrice'),
    condition: condition && CONDITIONS.includes(condition) ? condition : undefined,
    inStock: stock === 'true' ? true : stock === 'false' ? false : undefined,
    sort: (sort === 'price' || sort === 'distance' || sort === 'relevance' ? sort : undefined) as
      | 'price' | 'distance' | 'relevance' | undefined,
    lat: num('lat'),
    lng: num('lng'),
    radiusKm: num('radiusKm'),
    page: pageValue !== undefined && Number.isInteger(pageValue) && pageValue >= 1 ? pageValue : 1,
  };
}

function SearchContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { locale } = useLocale();
  const tr = useTr();
  const filters = parseFilters(new URLSearchParams(params.toString()));
  const [categories, setCategories] = useState<CategoryNode[]>([]);
  const [brands, setBrands] = useState<BrandOption[]>([]);
  const [loaded, setLoaded] = useState<{ key: string; result: SearchResult | null; error: string | null } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const imagePreviewUrl = useRef<string | null>(null);
  const key = params.toString();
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

  useEffect(() => {
    let cancelled = false;
    searchProducts(filters)
      .then((data) => !cancelled && setLoaded({ key, result: data, error: null }))
      .catch((e: unknown) => !cancelled && setLoaded({
        key,
        result: null,
        error: e instanceof ApiError ? e.message : tr('Could not load products.', 'পণ্য লোড করা যায়নি।'),
      }));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => () => {
    if (imagePreviewUrl.current) URL.revokeObjectURL(imagePreviewUrl.current);
  }, []);

  const selectImage = (file: File | null) => {
    if (imagePreviewUrl.current) URL.revokeObjectURL(imagePreviewUrl.current);
    imagePreviewUrl.current = file ? URL.createObjectURL(file) : null;
    setImageFile(file);
    setImagePreview(imagePreviewUrl.current);
  };

  const update = (changes: Record<string, string | number | boolean | undefined>) => {
    setActionError(null);
    const next = { ...filters, page: 1, ...changes } as Record<string, string | number | boolean | undefined>;
    router.push(`/search${toQuery(next)}`);
  };

  const submitSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const q = String(form.get('q') ?? '').trim();
    if (!q && imageFile) {
      setActionError(tr(
        'Image matching is planned for the AI search phase. Add a short product description to search the live catalogue.',
        'ছবি দিয়ে খোঁজার সুবিধাটি AI Search পর্যায়ে আসবে। এখন ক্যাটালগ খুঁজতে পণ্যের সংক্ষিপ্ত বর্ণনা লিখুন।',
      ));
      return;
    }
    if (!q) {
      update({ q: undefined });
      return;
    }
    update({ q });
    if (imageFile) {
      setActionError(tr(
        'Image preview selected. Current catalogue results are matched from your text description.',
        'ছবির preview নির্বাচিত হয়েছে। বর্তমানে ক্যাটালগের ফলাফল আপনার লেখা বর্ণনা দিয়ে খোঁজা হচ্ছে।',
      ));
    }
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setActionError(tr('Location is not available in this browser.', 'এই ব্রাউজারে অবস্থান সুবিধা নেই।'));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        update({ lat: pos.coords.latitude, lng: pos.coords.longitude, sort: 'distance' });
      },
      () => {
        setLocating(false);
        setActionError(tr('Location permission was denied.', 'অবস্থানের অনুমতি দেওয়া হয়নি।'));
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  const hasLocation = filters.lat !== undefined && filters.lng !== undefined;
  const totalPages = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;
  const name = (p: ProductSummary) => (locale === 'bn' && p.nameBn ? p.nameBn : p.nameEn);
  const compareBase = hasLocation ? { lat: filters.lat, lng: filters.lng } : {};
  const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/10';

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-700">{tr('Discover local products', 'স্থানীয় পণ্য খুঁজুন')}</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{tr('Find the right product, nearby.', 'কাছের দোকানে পছন্দের পণ্য খুঁজুন।')}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{tr('Compare real offers from verified local shops. Search by product name, brand, model or description.', 'যাচাইকৃত স্থানীয় দোকানের আসল অফার তুলনা করুন। পণ্যের নাম, ব্র্যান্ড, মডেল বা বর্ণনা দিয়ে খুঁজুন।')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3"><Link href="/shops/nearby" className="rounded-full bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white">{tr('Nearby shops', 'কাছের দোকান')}</Link><span className="rounded-full bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800">{tr('Bangla · English', 'বাংলা · English')}</span></div>
        </div>

        <form onSubmit={submitSearch} className="mt-5 space-y-3" role="search">
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">{tr('Search by name or description', 'নাম বা বর্ণনা দিয়ে খুঁজুন')}</span>
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true">⌕</span>
              <input
                key={filters.q}
                name="q"
                defaultValue={filters.q}
                aria-label={tr('Search by name or description', 'নাম বা বর্ণনা দিয়ে খুঁজুন')}
                placeholder={tr('e.g. Samsung A15, fresh rice, চাল ৫ কেজি…', 'যেমন: Samsung A15, fresh rice, চাল ৫ কেজি…')}
                className={`w-full rounded-2xl border border-slate-200 bg-slate-50 py-3.5 pl-10 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:ring-4 focus:ring-teal-600/10`}
              />
            </label>
            <button type="submit" className="rounded-2xl bg-teal-800 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-900 focus:outline-none focus:ring-4 focus:ring-teal-700/20">
              {tr('Search products', 'পণ্য খুঁজুন')}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50">
              <span aria-hidden="true">▧</span>
              {tr('Add product image', 'পণ্যের ছবি যোগ করুন')}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                aria-label={tr('Add product image', 'পণ্যের ছবি যোগ করুন')}
                onChange={(event) => selectImage(event.target.files?.[0] ?? null)}
              />
            </label>
            <span className="text-xs text-slate-500">{tr('Or describe what you are looking for.', 'অথবা কী খুঁজছেন তা লিখুন।')}</span>
            {imageFile && (
              <button type="button" onClick={() => selectImage(null)} className="text-xs font-semibold text-slate-500 underline underline-offset-2 hover:text-slate-800">
                {tr('Remove image', 'ছবি সরান')}
              </button>
            )}
          </div>

          {imageFile && imagePreview && (
            <div className="flex items-center gap-3 rounded-2xl border border-teal-100 bg-teal-50/60 p-3">
              {/* The image is a local preview only; image recognition is not active in this SRS phase. */}
              <Image src={imagePreview} alt={tr('Selected product reference', 'নির্বাচিত পণ্যের ছবি')} width={64} height={64} unoptimized className="h-16 w-16 rounded-xl border border-white object-cover shadow-sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-800">{imageFile.name}</p>
                <p className="text-xs text-slate-500">{tr('Image preview ready. Add a description to search the catalogue.', 'ছবির preview প্রস্তুত। ক্যাটালগ খুঁজতে বর্ণনা লিখুন।')}</p>
              </div>
            </div>
          )}
        </form>
      </section>

      {actionError && <p role="status" className="rounded-xl border border-teal-100 bg-teal-50 px-4 py-3 text-sm text-teal-900">{actionError}</p>}

      <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="h-fit space-y-5 rounded-3xl border border-slate-100 bg-white p-5 shadow-sm" aria-label={tr('Product filters', 'পণ্যের ফিল্টার')}>
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900">{tr('Filters', 'ফিল্টার')}</h2>
            <button type="button" onClick={() => router.push('/search')} className="text-xs font-semibold text-teal-800 hover:underline">{tr('Clear all', 'সব মুছুন')}</button>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-slate-700">{tr('Category', 'ক্যাটাগরি')}</span>
            <select value={filters.categoryId ?? ''} onChange={(e) => update({ categoryId: e.target.value || undefined })} className={inputClass}>
              <option value="">{tr('All categories', 'সব ক্যাটাগরি')}</option>
              {flattenCategories(categories).map((c) => <option key={c.id} value={c.id}>{`${'— '.repeat(c.depth)}${c.name}`}</option>)}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-slate-700">{tr('Brand', 'ব্র্যান্ড')}</span>
            <select aria-label={tr('Brand', 'ব্র্যান্ড')} value={filters.brandId ?? ''} onChange={(e) => update({ brandId: e.target.value || undefined })} className={inputClass}>
              <option value="">{tr('All brands', 'সব ব্র্যান্ড')}</option>
              {brands.map((brand) => <option key={brand.id} value={brand.id}>{locale === 'bn' && brand.nameBn ? brand.nameBn : brand.name}</option>)}
            </select>
          </label>

          <div>
            <p className="mb-1.5 text-sm font-semibold text-slate-700">{tr('Price range', 'দামের সীমা')}</p>
            <div className="grid grid-cols-2 gap-2">
              <label>
                <span className="sr-only">{tr('Minimum price', 'সর্বনিম্ন দাম')}</span>
                <input aria-label={tr('Min ৳', 'সর্বনিম্ন ৳')} key={filters.minPrice ?? ''} type="number" min={0} defaultValue={filters.minPrice ?? ''} onBlur={(e) => update({ minPrice: e.currentTarget.value ? Number(e.currentTarget.value) : undefined })} placeholder={tr('Min ৳', 'সর্বনিম্ন ৳')} className={inputClass} />
              </label>
              <label>
                <span className="sr-only">{tr('Maximum price', 'সর্বোচ্চ দাম')}</span>
                <input aria-label={tr('Max ৳', 'সর্বোচ্চ ৳')} key={filters.maxPrice ?? ''} type="number" min={0} defaultValue={filters.maxPrice ?? ''} onBlur={(e) => update({ maxPrice: e.currentTarget.value ? Number(e.currentTarget.value) : undefined })} placeholder={tr('Max ৳', 'সর্বোচ্চ ৳')} className={inputClass} />
              </label>
            </div>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-slate-700">{tr('Product condition', 'পণ্যের অবস্থা')}</span>
            <select value={filters.condition ?? ''} onChange={(e) => update({ condition: e.target.value || undefined })} className={inputClass}>
              <option value="">{tr('Any condition', 'সব ধরনের')}</option>
              {CONDITIONS.map((c) => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-slate-700">{tr('Availability', 'পণ্যের প্রাপ্যতা')}</span>
            <select aria-label={tr('Stock availability', 'স্টকের অবস্থা')} value={filters.inStock === true ? 'true' : filters.inStock === false ? 'false' : ''} onChange={(e) => update({ inStock: e.target.value === 'true' ? true : e.target.value === 'false' ? false : undefined })} className={inputClass}>
              <option value="">{tr('Any availability', 'সব')}</option>
              <option value="true">{tr('In stock', 'স্টকে আছে')}</option>
              <option value="false">{tr('Out of stock', 'স্টক নেই')}</option>
            </select>
          </label>

          <div>
            <p className="mb-1.5 text-sm font-semibold text-slate-700">{tr('Nearby shops', 'কাছের দোকান')}</p>
            <button type="button" onClick={useMyLocation} disabled={locating} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 disabled:opacity-50">
              <span className="mr-2" aria-hidden="true">⌖</span>
              {locating ? tr('Finding your location…', 'অবস্থান খোঁজা হচ্ছে…') : hasLocation ? tr('Location enabled', 'অবস্থান চালু আছে') : tr('Use my location', 'আমার অবস্থান ব্যবহার করুন')}
            </button>
            {hasLocation && (
              <label className="mt-2 block">
                <span className="mb-1 block text-xs text-slate-500">{tr('Search radius', 'অনুসন্ধানের ব্যাসার্ধ')}</span>
                <select value={filters.radiusKm ?? ''} onChange={(e) => update({ radiusKm: e.target.value ? Number(e.target.value) : undefined })} className={inputClass}>
                  <option value="">{tr('Any distance', 'যেকোনো দূরত্ব')}</option>
                  <option value="5">5 km</option><option value="10">10 km</option><option value="25">25 km</option><option value="50">50 km</option>
                </select>
              </label>
            )}
          </div>
        </aside>

        <section aria-live="polite" className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white px-4 py-3 shadow-sm">
            <div>
              <h2 className="font-bold text-slate-900">{tr('Products near you', 'আপনার কাছের পণ্য')}</h2>
              <p className="mt-0.5 text-xs text-slate-500">{loading ? tr('Finding matching products…', 'মিল থাকা পণ্য খোঁজা হচ্ছে…') : result ? tr(`${result.total} matching products`, `${result.total}টি পণ্য পাওয়া গেছে`) : tr('Browse verified shop listings', 'যাচাইকৃত দোকানের পণ্য দেখুন')}</p>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <span className="whitespace-nowrap text-slate-500">{tr('Sort by', 'সাজান')}</span>
              <select aria-label={tr('Sort by', 'সাজান')} value={filters.sort ?? 'relevance'} onChange={(e) => update({ sort: e.target.value })} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-teal-600">
                <option value="relevance">{tr('Relevance', 'প্রাসঙ্গিকতা')}</option>
                <option value="price">{tr('Lowest price', 'সর্বনিম্ন দাম')}</option>
                {hasLocation && <option value="distance">{tr('Nearest', 'সবচেয়ে কাছে')}</option>}
              </select>
            </label>
          </div>

          {loading && <StatePanel kind="loading">{tr('Loading products…', 'পণ্য লোড হচ্ছে…')}</StatePanel>}
          {!loading && error && <StatePanel kind="error">{error}</StatePanel>}
          {!loading && !error && result && result.items.length === 0 && (
            <StatePanel kind="empty">{tr('No products match your search. Try a broader description or remove a filter.', 'কোনো পণ্য মেলেনি। বর্ণনা সংক্ষিপ্ত করুন অথবা কোনো ফিল্টার সরিয়ে দেখুন।')}</StatePanel>
          )}
          {!loading && !error && result && result.items.length > 0 && (
            <>
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {result.items.map((p) => (
                  <li key={p.productId} className="group overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-teal-100 hover:shadow-md">
                    <Link href={`/products/${p.productId}${toQuery(compareBase)}`} className="block focus:outline-none focus:ring-2 focus:ring-inset focus:ring-teal-700">
                      <div className="relative flex h-40 items-center justify-center bg-gradient-to-br from-slate-50 via-white to-teal-50/60">
                        <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-white bg-white/90 text-3xl font-bold text-teal-800 shadow-sm" aria-hidden="true">
                          {(locale === 'bn' && p.category.nameBn ? p.category.nameBn : p.category.nameEn).slice(0, 1)}
                        </div>
                        <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2 py-1 text-[10px] font-medium text-slate-400">{tr('Photo not provided', 'ছবি নেই')}</span>
                        <span className="absolute bottom-3 left-3 rounded-full border border-white bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-slate-600">{locale === 'bn' && p.category.nameBn ? p.category.nameBn : p.category.nameEn}</span>
                      </div>
                      <div className="p-4 pb-2">
                        <h3 className="line-clamp-2 min-h-12 font-bold leading-6 text-slate-900 group-hover:text-teal-800">{name(p)}</h3>
                        <p className="mt-1 truncate text-xs text-slate-500">{[p.brand, p.model].filter(Boolean).join(' · ') || tr('Local product', 'স্থানীয় পণ্য')}</p>
                      </div>
                    </Link>
                    <div className="px-4 pb-4">
                      <div className="flex items-end justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{tr('Starting from', 'দাম শুরু')}</p>
                          <p className="mt-0.5 text-xl font-extrabold tracking-tight text-slate-900">{formatPrice(p.lowestPrice, locale)}</p>
                        </div>
                        <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${p.inStock ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                          {p.inStock ? tr('In stock', 'স্টকে আছে') : tr('Out of stock', 'স্টক নেই')}
                        </span>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                        <span>{tr(`${p.shopCount} verified shop(s)`, `${p.shopCount}টি যাচাইকৃত দোকান`)}</span>
                        {p.nearestDistanceKm !== null && <span>{p.nearestDistanceKm} km {tr('away', 'দূরে')}</span>}
                      </div>
                      <Link href={`/products/${p.productId}${toQuery(compareBase)}`} className="mt-3 flex w-full items-center justify-center rounded-xl bg-teal-800 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-900">
                        {tr('View shop offers', 'দোকানের অফার দেখুন')}
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
              {totalPages > 1 && (
                <div className="mt-6 flex items-center justify-center gap-3 rounded-2xl border border-slate-100 bg-white p-3 text-sm">
                  <button disabled={filters.page <= 1} onClick={() => update({ page: filters.page - 1 })} className="rounded-xl border border-slate-200 px-4 py-2 font-semibold disabled:opacity-40">{tr('Previous', 'আগের')}</button>
                  <span className="font-semibold text-slate-600">{filters.page} / {totalPages}</span>
                  <button disabled={filters.page >= totalPages} onClick={() => update({ page: filters.page + 1 })} className="rounded-xl border border-slate-200 px-4 py-2 font-semibold disabled:opacity-40">{tr('Next', 'পরের')}</button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export function SearchPage({ initialLocale }: { initialLocale?: Locale }) {
  return (
    <CatalogueShell initialLocale={initialLocale}>
      <React.Suspense fallback={<div className="rounded-2xl border border-slate-100 bg-white p-8 text-center text-sm text-slate-500">Loading catalogue…</div>}>
        <SearchContent />
      </React.Suspense>
    </CatalogueShell>
  );
}
