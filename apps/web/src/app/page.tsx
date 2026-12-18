'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiRequest } from '../lib/api-client';
import { CategoryNode, ProductSummary, getCategories, searchProducts, toQuery } from '../lib/catalogue';
import type { NearbyBranch } from '../components/catalogue/NearbyShopsMap';
import { LocaleProvider, useLocale } from '../components/i18n/LocaleProvider';

function HomeContent() {
  const router = useRouter();
  const { locale, setLocale } = useLocale();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState(false);
  const [categories, setCategories] = useState<CategoryNode[]>([]);
  const [loaded, setLoaded] = useState<{ key: string; items: ProductSummary[]; failed: boolean } | null>(null);
  const [nearby, setNearby] = useState<NearbyBranch[] | null>(null);
  const [nearbyFailed, setNearbyFailed] = useState(false);

  const useMyLocation = () => {
    setLocationError(false);
    if (!navigator.geolocation) {
      setLocationError(true);
      return;
    }
    setLocationLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoordinates({ lat: position.coords.latitude, lng: position.coords.longitude });
        setLocationLoading(false);
      },
      () => {
        setLocationError(true);
        setLocationLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  const bn = locale === 'bn';
  const key = `${search.trim()}|${category}|${coordinates?.lat ?? ''}|${coordinates?.lng ?? ''}`;

  const products = loaded?.key === key ? loaded.items : null;
  const loadError = loaded?.key === key && loaded.failed;

  useEffect(() => {
    getCategories(locale).then(setCategories).catch(() => setCategories([]));
  }, [locale]);

  useEffect(() => {
    if (!coordinates) { setNearby(null); setNearbyFailed(false); return; }
    let cancelled = false;
    apiRequest<{ items: NearbyBranch[]; suggestedRadiusKm: number | null }>(
      `/shops/nearby?lat=${encodeURIComponent(coordinates.lat)}&lng=${encodeURIComponent(coordinates.lng)}&radiusKm=5`,
    ).then((result) => {
      if (!cancelled) { setNearby(Array.isArray(result.items) ? result.items.slice(0, 3) : []); setNearbyFailed(false); }
    }).catch(() => {
      if (!cancelled) { setNearby([]); setNearbyFailed(true); }
    });
    return () => { cancelled = true; };
  }, [coordinates]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      searchProducts({
        q: search.trim() || undefined,
        categoryId: category || undefined,
        pageSize: 8,
        ...(coordinates ? { lat: coordinates.lat, lng: coordinates.lng, sort: 'distance' as const } : {}),
      })
        .then((r) => { if (!cancelled) setLoaded({ key, items: r.items, failed: false }); })
        .catch(() => { if (!cancelled) setLoaded({ key, items: [], failed: true }); });
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [key, search, category, coordinates]);

  return (
    <main className="min-h-screen bg-[#f7f9fc] text-slate-800">
      <div className="bg-[#102b52] px-4 py-2 text-center text-xs font-medium text-white sm:text-sm">
        {bn ? 'আপনার এলাকার বিশ্বস্ত দোকান, এখন এক জায়গায়!' : 'Your neighbourhood shops, all in one place!'}
      </div>

      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 lg:px-8">
          <Link href="/" className="flex shrink-0 items-center gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-xl font-bold text-white">S</span>
            <span className="text-xl font-extrabold tracking-tight text-[#102b52]">Smart<span className="text-blue-600">Mart</span></span>
          </Link>

          <div className="hidden items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600 md:flex">
            <span>📍</span>
            <button type="button" onClick={useMyLocation} disabled={locationLoading} className="font-semibold disabled:opacity-50">
              {locationLoading ? (bn ? 'লোকেশন নিচ্ছে…' : 'Getting location…') : coordinates ? (bn ? 'বর্তমান লোকেশন সক্রিয়' : 'Current location active') : (bn ? 'আমার লোকেশন' : 'Use my location')}
            </button>
          </div>

          <div className="hidden flex-1 items-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 focus-within:border-blue-500 md:flex md:max-w-xl">
            <span className="mr-2 text-lg">⌕</span>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={bn ? 'পণ্য বা দোকান খুঁজুন...' : 'Search products or shops...'} className="w-full bg-transparent text-sm outline-none" />
            <button onClick={() => router.push(`/search${toQuery({ q: search.trim() })}`)} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">
              {bn ? 'খুঁজুন' : 'Search'}
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button onClick={() => setLocale(bn ? 'en' : 'bn')} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-[#102b52] hover:bg-slate-50">
              {bn ? 'English' : 'বাংলা'}
            </button>
            <Link href="/onboarding" className="hidden rounded-lg bg-[#102b52] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-900 sm:inline-flex">
              {bn ? 'লগইন' : 'Sign in'}
            </Link>
          </div>
        </div>

        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 pb-3 md:hidden">
          <span>📍</span>
          <button type="button" onClick={useMyLocation} disabled={locationLoading} className="rounded-lg bg-slate-100 px-2 py-2 text-sm font-semibold disabled:opacity-50">
            {locationLoading ? (bn ? '…' : '…') : coordinates ? (bn ? 'লোকেশন চালু' : 'Location on') : (bn ? 'লোকেশন' : 'Use location')}
          </button>
          <form onSubmit={(e) => { e.preventDefault(); router.push(`/search${toQuery({ q: search.trim() })}`); }} className="flex min-w-0 flex-1 items-center rounded-lg border border-slate-200 bg-white px-3">
            <input value={search} onChange={(e) => setSearch(e.target.value)} aria-label={bn ? 'পণ্য খুঁজুন' : 'Search products'} placeholder={bn ? 'পণ্য খুঁজুন...' : 'Search products...'} className="w-full py-2.5 text-sm outline-none" />
            <button type="submit" aria-label={bn ? 'খুঁজুন' : 'Search'}>⌕</button>
          </form>
        </div>
      </header>

      {locationError && (
        <p role="alert" className="mx-auto max-w-7xl px-4 pt-3 text-sm text-amber-800">
          {bn ? 'লোকেশন অনুমতি দিন অথবা সার্চ পেজে ম্যানুয়ালি লোকেশন ব্যবহার করুন।' : 'Allow location access or use location controls on the search page.'}
        </p>
      )}

      <nav className="border-b border-slate-100 bg-white">
        <div className="mx-auto flex max-w-7xl gap-7 overflow-x-auto px-4 py-3 text-sm font-semibold text-slate-600 lg:px-8">
          <a href="#products" className="whitespace-nowrap text-blue-700">{bn ? 'সব পণ্য' : 'All products'}</a>
          <a href="#categories" className="whitespace-nowrap hover:text-blue-700">{bn ? 'ক্যাটাগরি' : 'Categories'}</a>
          <a href="#shops" className="whitespace-nowrap hover:text-blue-700">{bn ? 'কাছের দোকান' : 'Nearby shops'}</a>
          <Link href="/onboarding" className="whitespace-nowrap hover:text-blue-700">{bn ? 'বিক্রেতা হোন' : 'Become a seller'}</Link>
        </div>
      </nav>

      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-8 md:grid-cols-[1.4fr_0.8fr] md:py-12 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#102b52] via-[#174b83] to-blue-600 px-6 py-10 text-white sm:px-10 sm:py-14">
          <div className="relative z-10 max-w-xl">
            <span className="inline-flex rounded-full border border-white/30 bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide">
              {bn ? 'আপনার লোকাল মার্কেটপ্লেস' : 'YOUR LOCAL MARKETPLACE'}
            </span>
            <h1 className="mt-5 text-3xl font-extrabold leading-tight sm:text-5xl">
              {bn ? <>আপনার এলাকার বাজার,<br />এখন হাতের মুঠোয়।</> : <>Your local market,<br />just a click away.</>}
            </h1>
            <p className="mt-4 max-w-md text-sm leading-7 text-blue-100 sm:text-base">
              {bn ? 'কাছের বিশ্বস্ত দোকান থেকে পণ্য খুঁজুন, দাম তুলনা করুন এবং আপনার পছন্দের দোকান আবিষ্কার করুন।' : 'Discover nearby shops, explore products and compare prices from local sellers.'}
            </p>
            <a href="#products" className="mt-7 inline-flex rounded-xl bg-white px-6 py-3 text-sm font-bold text-[#102b52] shadow-lg transition hover:-translate-y-0.5">
              {bn ? 'পণ্য দেখুন →' : 'Explore products →'}
            </a>
          </div>
          <div className="pointer-events-none absolute -right-5 -top-8 text-[150px] opacity-15 sm:right-5 sm:text-[220px]">🛍️</div>
          <div className="pointer-events-none absolute -bottom-12 right-24 text-8xl opacity-20">🥬</div>
        </div>

        <div className="flex flex-col justify-between gap-4">
          <div className="rounded-3xl border border-blue-100 bg-blue-50 p-6">
            <div className="text-4xl">🏪</div>
            <h2 className="mt-4 text-xl font-extrabold text-[#102b52]">{bn ? 'আপনার ব্যবসা অনলাইনে আনুন' : 'Bring your shop online'}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{bn ? 'SmartMart-এ আপনার দোকান নিবন্ধন করুন এবং আরও ক্রেতার কাছে পৌঁছান।' : 'Register your shop on SmartMart and reach more local customers.'}</p>
            <Link href="/onboarding" className="mt-5 inline-flex rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800">
              {bn ? 'বিক্রেতা হিসেবে নিবন্ধন →' : 'Register as seller →'}
            </Link>
          </div>
          <div className="rounded-3xl border border-amber-100 bg-amber-50 p-5">
            <div className="flex items-center gap-3">
              <span className="text-3xl">📍</span>
              <div>
                <p className="font-bold text-[#102b52]">{bn ? 'আপনার নির্বাচিত এলাকা' : 'Your selected area'}</p>
                <p className="text-sm text-slate-600">{coordinates ? (bn ? 'আপনার বর্তমান অবস্থান' : 'Your current location') : (bn ? 'লোকেশন নির্বাচন করা হয়নি' : 'Location not set')}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="categories" className="mx-auto max-w-7xl px-4 py-6 lg:px-8">
        <div className="mb-5 flex items-end justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-blue-600">{bn ? 'ক্যাটাগরি অনুযায়ী' : 'BROWSE BY CATEGORY'}</p>
            <h2 className="mt-1 text-2xl font-extrabold text-[#102b52]">{bn ? 'কী খুঁজছেন?' : 'What are you looking for?'}</h2>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {[{ id: '', name: bn ? 'সব পণ্য' : 'All' }, ...categories.map((c) => ({ id: c.id, name: c.name }))].map((item) => (
            <button key={item.id || 'all'} onClick={() => { setCategory(item.id); document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' }); }} className={`flex flex-col items-center gap-2 rounded-2xl border p-4 transition hover:-translate-y-1 hover:border-blue-300 hover:shadow-md ${category === item.id ? 'border-blue-500 bg-blue-50' : 'border-slate-100 bg-white'}`}>
              <span className="text-center text-xs font-bold text-slate-700 sm:text-sm">{item.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section id="products" className="mx-auto max-w-7xl px-4 py-10 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-blue-600">{bn ? 'আপনার জন্য' : 'PICKED FOR YOU'}</p>
            <h2 className="mt-1 text-2xl font-extrabold text-[#102b52]">{bn ? 'পণ্য' : 'Products'}</h2>
            <p className="mt-1 text-sm text-slate-500">{bn ? 'ভেরিফাইড দোকানের পণ্য' : 'From verified local shops'}</p>
          </div>
          <Link href="/search" className="text-sm font-semibold text-blue-700">{bn ? 'সব দেখুন →' : 'See all →'}</Link>
        </div>

        {products === null ? (
          <p role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">{bn ? 'লোড হচ্ছে…' : 'Loading…'}</p>
        ) : loadError ? (
          <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-10 text-center text-sm text-red-800">{bn ? 'পণ্য লোড করা যায়নি।' : 'Could not load products.'}</p>
        ) : products.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {products.map((product) => (
              <Link key={product.productId} href={`/products/${product.productId}`} className="rounded-2xl border border-slate-100 bg-white p-4 transition hover:-translate-y-1 hover:shadow-lg">
                <h3 className="line-clamp-2 text-sm font-bold text-[#102b52]">{bn && product.nameBn ? product.nameBn : product.nameEn}</h3>
                <p className="mt-1 text-xs text-slate-500">{[product.brand, bn ? product.category.nameBn : product.category.nameEn].filter(Boolean).join(' · ')}</p>
                <p className="mt-3 text-base font-extrabold text-blue-700">৳{product.lowestPrice}</p>
                <p className="text-xs text-slate-500">{bn ? `${product.shopCount}টি দোকান` : `${product.shopCount} shop(s)`}</p>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="font-bold text-slate-700">{bn ? 'কোনো পণ্য পাওয়া যায়নি' : 'No products found'}</p>
            <button onClick={() => { setSearch(''); setCategory(''); }} className="mt-3 text-sm font-semibold text-blue-700">{bn ? 'সব পণ্য দেখুন' : 'Show all products'}</button>
          </div>
        )}
      </section>

      <section id="shops" className="bg-white py-12">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-blue-600">{bn ? 'আপনার আশেপাশে' : 'AROUND YOU'}</p>
              <h2 className="mt-1 text-2xl font-extrabold text-[#102b52]">{bn ? 'কাছের দোকানগুলো' : 'Nearby shops'}</h2>
              <p className="mt-1 text-sm text-slate-500">{bn ? 'আপনার অবস্থানের ৫ কিমির মধ্যে বাস্তব দোকান' : 'Real shops within 5 km of your location'}</p>
            </div>
            <Link href="/shops/nearby" className="text-sm font-semibold text-blue-700">{bn ? 'সব কাছের দোকান দেখুন →' : 'Explore nearby shops →'}</Link>
          </div>
          {!coordinates ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
              <p className="font-semibold text-slate-800">{bn ? 'কাছের দোকান দেখতে আপনার অবস্থান নির্বাচন করুন।' : 'Choose your location to discover nearby shops.'}</p>
              <button type="button" onClick={useMyLocation} disabled={locationLoading} className="mt-3 min-h-11 rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {locationLoading ? (bn ? 'অবস্থান নেওয়া হচ্ছে…' : 'Getting location…') : (bn ? 'আমার অবস্থান ব্যবহার করুন' : 'Use my location')}
              </button>
            </div>
          ) : nearby === null ? (
            <p role="status" className="rounded-2xl border border-dashed p-8 text-center text-sm text-slate-500">{bn ? 'কাছের দোকান লোড হচ্ছে…' : 'Loading nearby shops…'}</p>
          ) : nearbyFailed ? (
            <div role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
              {bn ? 'কাছের দোকান লোড করা যায়নি। আবার চেষ্টা করুন অথবা কাছের দোকান পেজ খুলুন।' : 'Nearby shops could not be loaded. Try again or open nearby shops.'}
              <button type="button" onClick={() => setCoordinates({ ...coordinates })} className="ml-2 font-bold underline">{bn ? 'আবার চেষ্টা করুন' : 'Retry'}</button>
            </div>
          ) : nearby.length === 0 ? (
            <div className="rounded-2xl border border-dashed p-8 text-center">
              <p className="font-semibold">{bn ? '৫ কিমির মধ্যে কোনো দোকান পাওয়া যায়নি।' : 'No shops found within 5 km.'}</p>
              <Link href="/shops/nearby" className="mt-3 inline-block text-sm font-semibold text-blue-700 underline">{bn ? 'ব্যাসার্ধ বাড়িয়ে খুঁজুন' : 'Search with a larger radius'}</Link>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {nearby.map((shop) => (
                <article key={shop.branchId} className="rounded-2xl border border-slate-100 p-5 transition hover:border-blue-200 hover:shadow-md">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-extrabold text-[#102b52]">{shop.shopName}</h3>
                      <p className="mt-1 text-xs text-slate-500">{shop.businessName}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${shop.isOpen ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{shop.isOpen ? (bn ? 'খোলা' : 'Open') : (bn ? 'বন্ধ' : 'Closed')}</span>
                  </div>
                  <p className="mt-3 text-sm text-slate-600">{shop.addressLine}, {shop.area}, {shop.district}</p>
                  <p className="mt-2 text-xs font-semibold text-blue-700">{shop.distanceKm} km · {shop.deliveryAvailable ? (bn ? 'ডেলিভারি আছে' : 'Delivery available') : (bn ? 'পিকআপ / দোকান থেকে সংগ্রহ' : 'Pickup / in-store')}</p>
                  <div className="mt-4 flex flex-wrap gap-3 text-sm font-semibold">
                    <Link href={`/shops/${shop.slug}`} className="text-blue-700 underline">{bn ? 'দোকানের বিস্তারিত' : 'Shop details'}</Link>
                    <a href={`https://www.google.com/maps/dir/?api=1&destination=${shop.latitude},${shop.longitude}`} target="_blank" rel="noreferrer" className="text-blue-700 underline">{bn ? 'দিকনির্দেশনা' : 'Directions'}</a>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-5 rounded-3xl bg-[#102b52] p-7 text-white sm:flex-row sm:items-center sm:p-10">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-blue-200">{bn ? 'লোকাল ব্যবসার পাশে' : 'SUPPORT LOCAL BUSINESS'}</p>
            <h2 className="mt-2 text-2xl font-extrabold">{bn ? 'আপনিও কি একজন দোকান মালিক?' : 'Are you a local shop owner?'}</h2>
            <p className="mt-2 text-sm text-blue-100">{bn ? 'আজই SmartMart-এ আপনার ব্যবসা নিবন্ধন করুন।' : 'Register your business on SmartMart today.'}</p>
          </div>
          <Link href="/onboarding" className="shrink-0 rounded-xl bg-white px-6 py-3 text-sm font-bold text-[#102b52] hover:bg-blue-50">{bn ? 'দোকান নিবন্ধন করুন →' : 'Register your shop →'}</Link>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <div className="font-extrabold text-[#102b52]">Smart<span className="text-blue-600">Mart</span></div>
          <p>{bn ? 'বাংলাদেশের লোকাল মার্কেটপ্লেস।' : 'Your local marketplace in Bangladesh.'}</p>
          <Link href="/onboarding" className="font-semibold text-blue-700 hover:text-blue-900">{bn ? 'লগইন / বিক্রেতা নিবন্ধন' : 'Login / Seller registration'}</Link>
          <p>© 2026 SmartMart</p>
        </div>
      </footer>
    </main>
  );
}


export default function Home() {
  return <LocaleProvider><HomeContent /></LocaleProvider>;
}
