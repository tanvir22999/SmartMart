'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api-client';

type NearbyBranch = {
  branchId: string; shopId: string; shopName: string; slug: string; businessName: string;
  phone: string | null; addressLine: string; area: string; district: string;
  latitude: number; longitude: number; distanceKm: number; isOpen: boolean;
  deliveryAvailable: boolean; hasPublicListings: boolean;
};

export function NearbyShopsPage() {
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [radius, setRadius] = useState('5');
  const [items, setItems] = useState<NearbyBranch[]>([]);
  const [view, setView] = useState<'list' | 'map'>('list');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);

  async function search(latitude = lat, longitude = lng, radiusKm = radius) {
    if (!latitude.trim() || !longitude.trim() || !Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude))) { setError('Enter a valid latitude and longitude, or use your device location.'); return; }
    setLoading(true); setError('');
    try {
      const result = await apiRequest<{items: NearbyBranch[]; suggestedRadiusKm: number | null}>(
        `/shops/nearby?lat=${encodeURIComponent(latitude)}&lng=${encodeURIComponent(longitude)}&radiusKm=${encodeURIComponent(radiusKm)}`,
      );
      setItems(result.items); setSearched(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nearby shops could not be loaded.');
    } finally { setLoading(false); }
  }

  function useLocation() {
    if (!navigator.geolocation) { setError('Location is not available. Enter coordinates manually.'); return; }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextLat = String(position.coords.latitude);
        const nextLng = String(position.coords.longitude);
        setLat(nextLat); setLng(nextLng);
        void search(nextLat, nextLng);
      },
      () => { setLoading(false); setError('Location permission was denied. You can enter coordinates manually.'); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }

  const mapQuery = encodeURIComponent(items.length ? `${items[0].latitude},${items[0].longitude}` : (lat && lng ? `${lat},${lng}` : 'Bangladesh'));
  return (
    <main className="mx-auto w-full max-w-6xl space-y-5 px-4 py-8">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-teal-700">SmartMart · Local discovery</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">Nearby shops</h1>
        <p className="mt-2 text-sm text-slate-600">Find verified shops by your current location or manually entered map coordinates.</p>
      </header>
      <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-4">
        <label className="text-sm font-medium text-slate-700">Latitude<input className="mt-1 w-full rounded-lg border p-2" value={lat} onChange={(e) => setLat(e.target.value)} inputMode="decimal" /></label>
        <label className="text-sm font-medium text-slate-700">Longitude<input className="mt-1 w-full rounded-lg border p-2" value={lng} onChange={(e) => setLng(e.target.value)} inputMode="decimal" /></label>
        <label className="text-sm font-medium text-slate-700">Radius<select className="mt-1 w-full rounded-lg border p-2" value={radius} onChange={(e) => setRadius(e.target.value)}><option value="1">1 km</option><option value="3">3 km</option><option value="5">5 km</option><option value="10">10 km</option><option value="20">20 km</option><option value="50">50 km</option></select></label>
        <div className="flex flex-wrap items-end gap-2"><button onClick={() => useLocation()} className="rounded-lg border px-3 py-2 text-sm">Use my location</button><button onClick={() => void search()} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white" disabled={loading}>{loading ? 'Searching…' : 'Search'}</button></div>
      </section>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-600">{searched ? `${items.length} nearby branch(es) found` : 'Search nearby shops'}</p>
        <div className="flex rounded-lg border p-1"><button onClick={() => setView('list')} className={`rounded-md px-3 py-1.5 text-sm ${view === 'list' ? 'bg-slate-900 text-white' : ''}`}>List</button><button onClick={() => setView('map')} className={`rounded-md px-3 py-1.5 text-sm ${view === 'map' ? 'bg-slate-900 text-white' : ''}`}>Map</button></div>
      </div>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {view === 'map' && <div className="overflow-hidden rounded-2xl border bg-slate-100"><iframe title="Nearby shops map" className="h-[420px] w-full" loading="lazy" src={`https://www.google.com/maps?q=${mapQuery}&output=embed`} /><p className="p-2 text-xs text-slate-500">Map preview. Open a shop card for exact directions.</p></div>}
      {view === 'list' && <section className="grid gap-3 md:grid-cols-2">
        {items.map((shop) => <article key={shop.branchId} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3"><div><h2 className="font-bold text-slate-900">{shop.shopName}</h2><p className="text-sm text-slate-500">{shop.businessName}</p></div><span className={`rounded-full px-2 py-1 text-xs font-semibold ${shop.isOpen ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{shop.isOpen ? 'Open' : 'Closed'}</span></div>
          <p className="mt-3 text-sm text-slate-600">{shop.addressLine}, {shop.area}, {shop.district}</p>
          <p className="mt-1 text-sm text-slate-600">{shop.distanceKm} km away · {shop.deliveryAvailable ? 'Delivery available' : 'Pickup / in-store'}</p>
          <div className="mt-4 flex flex-wrap gap-3 text-sm"><Link className="font-semibold text-teal-700" href={`/shops/${shop.slug}`}>Shop details</Link><a className="font-semibold text-teal-700" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${shop.latitude},${shop.longitude}`}>Directions</a>{shop.phone && <a className="font-semibold text-teal-700" href={`tel:${shop.phone}`}>Call</a>}</div>
        </article>)}
      </section>}
      {searched && !items.length && !loading && <div className="rounded-2xl border border-dashed p-8 text-center"><p className="font-semibold">No shops found in this radius.</p><p className="mt-1 text-sm text-slate-500">Try a larger radius or choose another map point.</p><button className="mt-3 rounded-lg bg-teal-700 px-4 py-2 text-sm text-white" onClick={() => { const next = String(Math.min(100, Number(radius) * 2)); setRadius(next); void search(lat, lng, next); }}>Expand to {Math.min(100, Number(radius) * 2)} km</button></div>}
    </main>
  );
}
