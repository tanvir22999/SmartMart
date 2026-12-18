'use client';

import Link from 'next/link';
import { useCallback, useState } from 'react';
import { apiRequest } from '../../lib/api-client';
import { useLocale } from '../i18n/LocaleProvider';
import { useTr } from './CatalogueShell';
import { NearbyShopsMap, type NearbyBranch } from './NearbyShopsMap';

export function NearbyShopsPage() {
  const { messages, toggleLocale, locale } = useLocale();
  const tr = useTr();
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [radius, setRadius] = useState('5');
  const [items, setItems] = useState<NearbyBranch[]>([]);
  const [view, setView] = useState<'list' | 'map'>('list');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mapError, setMapError] = useState('');
  const [searched, setSearched] = useState(false);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);

  const mapFailureMessage = tr(
    'The map could not be loaded. The nearby shop list is still available below.',
    'মানচিত্র লোড করা যায়নি। কাছের দোকানের তালিকা নিচে পাওয়া যাবে।',
  );
  const handleMapError = useCallback(() => {
    setMapError(mapFailureMessage);
    setView('list');
  }, [mapFailureMessage]);

  async function search(latitude = lat, longitude = lng, radiusKm = radius) {
    if (
      !latitude.trim() ||
      !longitude.trim() ||
      !Number.isFinite(Number(latitude)) ||
      !Number.isFinite(Number(longitude)) ||
      Number(latitude) < -90 ||
      Number(latitude) > 90 ||
      Number(longitude) < -180 ||
      Number(longitude) > 180
    ) {
      setError(tr('Enter a valid latitude and longitude, or use your device location.', 'সঠিক অক্ষাংশ ও দ্রাঘিমাংশ লিখুন অথবা ডিভাইসের অবস্থান ব্যবহার করুন।'));
      return;
    }
    setLoading(true);
    setError('');
    setMapError('');
    try {
      const result = await apiRequest<{ items: NearbyBranch[]; suggestedRadiusKm: number | null }>(
        `/shops/nearby?lat=${encodeURIComponent(latitude)}&lng=${encodeURIComponent(longitude)}&radiusKm=${encodeURIComponent(radiusKm)}`,
      );
      setItems(Array.isArray(result.items) ? result.items : []);
      setSelectedBranchId(null);
      setSearched(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : tr('Nearby shops could not be loaded.', 'কাছের দোকানের তথ্য লোড করা যায়নি।'));
    } finally {
      setLoading(false);
    }
  }

  function requestCurrentLocation() {
    if (!navigator.geolocation) {
      setError(tr('Location is not available. Enter coordinates manually.', 'লোকেশন পাওয়া যাচ্ছে না। অক্ষাংশ ও দ্রাঘিমাংশ লিখুন।'));
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextLat = String(position.coords.latitude);
        const nextLng = String(position.coords.longitude);
        setLat(nextLat);
        setLng(nextLng);
        void search(nextLat, nextLng);
      },
      () => {
        setLoading(false);
        setError(tr('Location permission was denied. You can enter coordinates manually.', 'লোকেশন ব্যবহারের অনুমতি দেওয়া হয়নি। চাইলে অক্ষাংশ ও দ্রাঘিমাংশ লিখুন।'));
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }

  const latitude = lat.trim() && Number.isFinite(Number(lat)) ? Number(lat) : null;
  const longitude = lng.trim() && Number.isFinite(Number(lng)) ? Number(lng) : null;
  const selectedBranch = items.find((shop) => shop.branchId === selectedBranchId) ?? null;

  return (
    <main className="mx-auto w-full max-w-6xl space-y-5 px-4 py-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-teal-700">{tr('SmartMart · Local discovery', 'SmartMart · স্থানীয় দোকান খুঁজুন')}</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">{tr('Nearby shops', 'কাছের দোকান')}</h1>
          <p className="mt-2 text-sm text-slate-600">{tr('Find verified shops by your current location or manually entered map coordinates.', 'আপনার বর্তমান অবস্থান অথবা মানচিত্রের স্থানাঙ্ক দিয়ে যাচাইকৃত দোকান খুঁজুন।')}</p>
        </div>
        <button type="button" onClick={toggleLocale} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold">{messages.common.switchLang}</button>
      </header>

      <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-4" aria-label={tr('Search location', 'অবস্থান অনুসন্ধান')}>
        <label className="text-sm font-medium text-slate-700">
          {tr('Latitude', 'অক্ষাংশ')}
          <input aria-label={tr('Latitude', 'অক্ষাংশ')} className="mt-1 w-full rounded-lg border p-2" value={lat} onChange={(e) => setLat(e.target.value)} inputMode="decimal" />
        </label>
        <label className="text-sm font-medium text-slate-700">
          {tr('Longitude', 'দ্রাঘিমাংশ')}
          <input aria-label={tr('Longitude', 'দ্রাঘিমাংশ')} className="mt-1 w-full rounded-lg border p-2" value={lng} onChange={(e) => setLng(e.target.value)} inputMode="decimal" />
        </label>
        <label className="text-sm font-medium text-slate-700">
          {tr('Radius', 'ব্যাসার্ধ')}
          <select aria-label={tr('Radius', 'ব্যাসার্ধ')} className="mt-1 w-full rounded-lg border p-2" value={radius} onChange={(e) => setRadius(e.target.value)}>
            <option value="1">1 km</option><option value="3">3 km</option><option value="5">5 km</option><option value="10">10 km</option><option value="20">20 km</option><option value="50">50 km</option>
          </select>
        </label>
        <div className="flex flex-wrap items-end gap-2">
          <button type="button" onClick={requestCurrentLocation} className="rounded-lg border px-3 py-2 text-sm">{tr('Use my location', 'আমার অবস্থান ব্যবহার করুন')}</button>
          <button type="button" onClick={() => void search()} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60" disabled={loading}>
            {loading ? tr('Searching…', 'খোঁজা হচ্ছে…') : tr('Search', 'খুঁজুন')}
          </button>
        </div>
      </section>

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {mapError && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{mapError}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm text-slate-600">
          {searched ? tr(`${items.length} nearby branch(es) found`, `${items.length}টি কাছের শাখা পাওয়া গেছে`) : tr('Search nearby shops', 'কাছের দোকান খুঁজুন')}
        </p>
        <div className="flex rounded-lg border p-1" role="group" aria-label={tr('Nearby results view', 'ফলাফল দেখার ধরন')}>
          <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')} className={`rounded-md px-3 py-1.5 text-sm ${view === 'list' ? 'bg-slate-900 text-white' : ''}`}>{tr('List', 'তালিকা')}</button>
          <button type="button" aria-pressed={view === 'map'} onClick={() => { setMapError(''); setView('map'); }} className={`rounded-md px-3 py-1.5 text-sm ${view === 'map' ? 'bg-slate-900 text-white' : ''}`}>{tr('Map', 'মানচিত্র')}</button>
        </div>
      </div>

      {view === 'map' && (
        <section className="space-y-3" aria-label={tr('Nearby shop map', 'কাছের দোকানের মানচিত্র')}>
          <NearbyShopsMap
            items={items}
            originLatitude={latitude}
            originLongitude={longitude}
            locale={locale}
            onSelect={setSelectedBranchId}
            onError={handleMapError}
          />
          {selectedBranch && (
            <aside className="rounded-xl border border-teal-200 bg-teal-50 p-4" aria-live="polite">
              <p className="text-xs font-bold uppercase tracking-wide text-teal-800">{tr('Selected shop', 'নির্বাচিত দোকান')}</p>
              <h2 className="mt-1 font-bold text-slate-900">{selectedBranch.shopName}</h2>
              <p className="mt-1 text-sm text-slate-700">{selectedBranch.addressLine}, {selectedBranch.area}, {selectedBranch.district}</p>
              <p className="mt-1 text-sm text-slate-700">~{selectedBranch.distanceKm} km {tr('approx. straight-line distance', 'আনুমানিক সরলরেখার দূরত্ব')}</p>
              <div className="mt-3 flex flex-wrap gap-4 text-sm font-semibold">
                <Link className="text-teal-800 underline underline-offset-2" href={`/shops/${selectedBranch.slug}`}>{tr('Shop details', 'দোকানের বিস্তারিত')}</Link>
                <a className="text-teal-800 underline underline-offset-2" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${selectedBranch.latitude},${selectedBranch.longitude}`}>{tr('Directions', 'দিকনির্দেশনা')}</a>
              </div>
            </aside>
          )}
          {!items.length && searched && <p className="rounded-xl border border-dashed p-4 text-sm text-slate-600">{tr('No shops found in this radius. Try a larger radius.', 'এই ব্যাসার্ধে কোনো দোকান পাওয়া যায়নি। ব্যাসার্ধ বাড়িয়ে দেখুন।')}</p>}
        </section>
      )}

      {view === 'list' && (
        <section className="grid gap-3 md:grid-cols-2" aria-label={tr('Nearby shop results', 'কাছের দোকানের ফলাফল')}>
          {items.map((shop) => (
            <article key={shop.branchId} className={`rounded-2xl border bg-white p-4 shadow-sm ${selectedBranchId === shop.branchId ? 'border-teal-500 ring-2 ring-teal-100' : 'border-slate-200'}`}>
              <div className="flex items-start justify-between gap-3">
                <div><h2 className="font-bold text-slate-900">{shop.shopName}</h2><p className="text-sm text-slate-500">{shop.businessName}</p></div>
                <span className={`rounded-full px-2 py-1 text-xs font-semibold ${shop.isOpen ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{shop.isOpen ? tr('Open', 'খোলা') : tr('Closed', 'বন্ধ')}</span>
              </div>
              <p className="mt-3 text-sm text-slate-600">{shop.addressLine}, {shop.area}, {shop.district}</p>
              <p className="mt-1 text-sm text-slate-600">~{shop.distanceKm} km {tr('approx. straight-line distance', 'আনুমানিক সরলরেখার দূরত্ব')} · {shop.deliveryAvailable ? tr('Delivery available', 'হোম ডেলিভারি আছে') : tr('Pickup / in-store', 'দোকান থেকে সংগ্রহ')}</p>
              <div className="mt-4 flex flex-wrap gap-3 text-sm">
                <Link className="font-semibold text-teal-700" href={`/shops/${shop.slug}`}>{tr('Shop details', 'দোকানের বিস্তারিত')}</Link>
                <a className="font-semibold text-teal-700" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${shop.latitude},${shop.longitude}`}>{tr('Directions', 'দিকনির্দেশনা')}</a>
                {shop.phone && <a className="font-semibold text-teal-700" href={`tel:${shop.phone}`}>{tr('Call', 'কল করুন')}</a>}
              </div>
            </article>
          ))}
        </section>
      )}

      {searched && !items.length && !loading && view === 'list' && (
        <div className="rounded-2xl border border-dashed p-8 text-center">
          <p className="font-semibold">{tr('No shops found in this radius.', 'এই ব্যাসার্ধে কোনো দোকান পাওয়া যায়নি।')}</p>
          <p className="mt-1 text-sm text-slate-500">{tr('Try a larger radius or choose another map point.', 'ব্যাসার্ধ বাড়িয়ে দেখুন অথবা মানচিত্রে অন্য স্থান নির্বাচন করুন।')}</p>
          <button type="button" className="mt-3 rounded-lg bg-teal-700 px-4 py-2 text-sm text-white" onClick={() => { const next = String(Math.min(100, Number(radius) * 2)); setRadius(next); void search(lat, lng, next); }}>
            {tr('Expand radius to', 'ব্যাসার্ধ বাড়ান')} {Math.min(100, Number(radius) * 2)} km
          </button>
        </div>
      )}
    </main>
  );
}
