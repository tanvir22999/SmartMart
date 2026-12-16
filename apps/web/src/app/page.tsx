'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';

const products = [
  { id: 1, name: 'Fresh Red Tomatoes', bn: 'তাজা লাল টমেটো', category: 'Groceries', price: 45, old: 55, unit: 'kg', emoji: '🍅', color: 'bg-red-50', shop: 'Fresh Basket' },
  { id: 2, name: 'Premium Miniket Rice', bn: 'প্রিমিয়াম মিনিকেট চাল', category: 'Groceries', price: 72, old: 80, unit: 'kg', emoji: '🍚', color: 'bg-amber-50', shop: 'Daily Needs' },
  { id: 3, name: 'Fresh Milk', bn: 'তাজা দুধ', category: 'Dairy', price: 90, old: 100, unit: 'litre', emoji: '🥛', color: 'bg-blue-50', shop: 'Dairy House' },
  { id: 4, name: 'Sweet Mango', bn: 'মিষ্টি আম', category: 'Fruits', price: 120, old: 140, unit: 'kg', emoji: '🥭', color: 'bg-yellow-50', shop: 'Fruit Corner' },
  { id: 5, name: 'Fresh Potatoes', bn: 'তাজা আলু', category: 'Groceries', price: 35, old: 40, unit: 'kg', emoji: '🥔', color: 'bg-orange-50', shop: 'Fresh Basket' },
  { id: 6, name: 'Farm Fresh Eggs', bn: 'খামারের ডিম', category: 'Dairy', price: 150, old: 160, unit: 'dozen', emoji: '🥚', color: 'bg-yellow-50', shop: 'Daily Needs' },
  { id: 7, name: 'Green Capsicum', bn: 'সবুজ ক্যাপসিকাম', category: 'Vegetables', price: 80, old: 95, unit: 'kg', emoji: '🫑', color: 'bg-green-50', shop: 'Fresh Basket' },
  { id: 8, name: 'Fresh Bananas', bn: 'পাকা কলা', category: 'Fruits', price: 60, old: 70, unit: 'dozen', emoji: '🍌', color: 'bg-yellow-50', shop: 'Fruit Corner' },
];

const shops = [
  { name: 'Fresh Basket', bn: 'ফ্রেশ বাস্কেট', type: 'Fresh vegetables & fruits', area: 'Zindabazar, Sylhet', emoji: '🥬', color: 'bg-green-100' },
  { name: 'Daily Needs', bn: 'ডেইলি নিডস', type: 'Daily grocery essentials', area: 'Ambarkhana, Sylhet', emoji: '🛒', color: 'bg-blue-100' },
  { name: 'Dairy House', bn: 'ডেইরি হাউস', type: 'Milk, eggs & dairy', area: 'Subidbazar, Sylhet', emoji: '🥛', color: 'bg-sky-100' },
];

const categories = [
  { name: 'All', bn: 'সব পণ্য', emoji: '✨' },
  { name: 'Groceries', bn: 'মুদি পণ্য', emoji: '🛍️' },
  { name: 'Vegetables', bn: 'শাকসবজি', emoji: '🥦' },
  { name: 'Fruits', bn: 'ফলমূল', emoji: '🍎' },
  { name: 'Dairy', bn: 'দুধ ও ডিম', emoji: '🥛' },
];

export default function Home() {
  const [locale, setLocale] = useState<'bn' | 'en'>('bn');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [location, setLocation] = useState('Sylhet');

  const bn = locale === 'bn';

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory = category === 'All' || product.category === category;
      const matchesSearch =
        !query ||
        product.name.toLowerCase().includes(query) ||
        product.bn.includes(query) ||
        product.shop.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [search, category]);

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
            <label htmlFor="desktop-location" className="sr-only">Location</label>
            <select id="desktop-location" value={location} onChange={(e) => setLocation(e.target.value)} className="max-w-32 bg-transparent font-semibold outline-none">
              <option value="Sylhet">Sylhet</option>
              <option value="Dhaka">Dhaka</option>
              <option value="Cumilla">Cumilla</option>
              <option value="Chattogram">Chattogram</option>
            </select>
          </div>

          <div className="hidden flex-1 items-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 focus-within:border-blue-500 md:flex md:max-w-xl">
            <span className="mr-2 text-lg">⌕</span>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={bn ? 'পণ্য বা দোকান খুঁজুন...' : 'Search products or shops...'} className="w-full bg-transparent text-sm outline-none" />
            <button onClick={() => document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' })} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">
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
          <select value={location} onChange={(e) => setLocation(e.target.value)} className="rounded-lg bg-slate-100 px-2 py-2 text-sm outline-none">
            <option value="Sylhet">Sylhet</option>
            <option value="Dhaka">Dhaka</option>
            <option value="Cumilla">Cumilla</option>
            <option value="Chattogram">Chattogram</option>
          </select>
          <div className="flex min-w-0 flex-1 items-center rounded-lg border border-slate-200 bg-white px-3">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={bn ? 'পণ্য খুঁজুন...' : 'Search products...'} className="w-full py-2.5 text-sm outline-none" />
            <span>⌕</span>
          </div>
        </div>
      </header>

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
                <p className="text-sm text-slate-600">{location}, Bangladesh</p>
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
          {categories.map((item) => (
            <button key={item.name} onClick={() => { setCategory(item.name); document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' }); }} className={`flex flex-col items-center gap-2 rounded-2xl border p-4 transition hover:-translate-y-1 hover:border-blue-300 hover:shadow-md ${category === item.name ? 'border-blue-500 bg-blue-50' : 'border-slate-100 bg-white'}`}>
              <span className="text-3xl">{item.emoji}</span>
              <span className="text-center text-xs font-bold text-slate-700 sm:text-sm">{bn ? item.bn : item.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section id="products" className="mx-auto max-w-7xl px-4 py-10 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-blue-600">{bn ? 'আপনার জন্য' : 'PICKED FOR YOU'}</p>
            <h2 className="mt-1 text-2xl font-extrabold text-[#102b52]">{bn ? 'জনপ্রিয় পণ্য' : 'Popular products'}</h2>
            <p className="mt-1 text-sm text-slate-500">{bn ? 'লোকাল দোকানের কিছু নমুনা পণ্য' : 'Sample products from local shops'}</p>
          </div>
          <span className="rounded-full bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-800">{bn ? 'ডেমো ডেটা' : 'Demo data'}</span>
        </div>

        {filteredProducts.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {filteredProducts.map((product) => (
              <article key={product.id} className="group overflow-hidden rounded-2xl border border-slate-100 bg-white transition hover:-translate-y-1 hover:shadow-lg">
                <div className={`relative flex h-36 items-center justify-center sm:h-44 ${product.color}`}>
                  <span className="text-7xl transition duration-300 group-hover:scale-110">{product.emoji}</span>
                  <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2 py-1 text-[10px] font-bold text-green-700">{bn ? 'নমুনা' : 'SAMPLE'}</span>
                </div>
                <div className="p-3 sm:p-4">
                  <h3 className="line-clamp-1 text-sm font-bold text-[#102b52]">{bn ? product.bn : product.name}</h3>
                  <p className="mt-1 text-xs text-slate-500">🏪 {product.shop}</p>
                  <div className="mt-3 flex items-center justify-between gap-1">
                    <div>
                      <span className="text-base font-extrabold text-blue-700">৳{product.price}</span>
                      <span className="ml-1 text-xs text-slate-400 line-through">৳{product.old}</span>
                      <p className="text-[10px] text-slate-400">/ {product.unit}</p>
                    </div>
                    <span className="rounded-lg bg-blue-50 px-2 py-1 text-xs font-bold text-blue-700">{bn ? 'দেখুন' : 'Explore'}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <span className="text-4xl">🔎</span>
            <p className="mt-3 font-bold text-slate-700">{bn ? 'কোনো পণ্য পাওয়া যায়নি' : 'No products found'}</p>
            <button onClick={() => { setSearch(''); setCategory('All'); }} className="mt-3 text-sm font-semibold text-blue-700">{bn ? 'সব পণ্য দেখুন' : 'Show all products'}</button>
          </div>
        )}
      </section>

      <section id="shops" className="bg-white py-12">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <div className="mb-6">
            <p className="text-xs font-bold uppercase tracking-widest text-blue-600">{bn ? 'আপনার আশেপাশে' : 'AROUND YOU'}</p>
            <h2 className="mt-1 text-2xl font-extrabold text-[#102b52]">{bn ? 'কাছের দোকানগুলো' : 'Nearby shops'}</h2>
            <p className="mt-1 text-sm text-slate-500">{bn ? 'নমুনা দোকান — বাস্তব দোকানের তালিকা পরে যুক্ত হবে' : 'Sample shops — live shop listings will be connected later'}</p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {shops.map((shop) => (
              <article key={shop.name} className="flex items-center gap-4 rounded-2xl border border-slate-100 p-5 transition hover:border-blue-200 hover:shadow-md">
                <div className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-3xl ${shop.color}`}>{shop.emoji}</div>
                <div className="min-w-0">
                  <h3 className="font-extrabold text-[#102b52]">{bn ? shop.bn : shop.name}</h3>
                  <p className="mt-1 text-xs text-slate-500">{shop.type}</p>
                  <p className="mt-2 text-xs font-semibold text-blue-700">📍 {shop.area}</p>
                </div>
              </article>
            ))}
          </div>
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
