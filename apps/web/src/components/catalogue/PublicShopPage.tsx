'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { apiRequest } from '../../lib/api-client';
import { formatDhakaDateTime } from '../../lib/dhaka-time';

type ShopData = {
  id: string; name: string; slug: string;
  business: { businessName: string; businessPhone: string | null; businessEmail: string | null };
  branches: Array<{ id: string; name: string; addressLine: string; area: string; district: string; phone: string | null; latitude: number; longitude: number; deliveryAvailable: boolean; isOpen: boolean; openingHours: Array<{dayOfWeek:number;opensAt:string|null;closesAt:string|null;isClosed:boolean}>; closures: Array<{startsAt:string;endsAt:string;reason:string|null}> }>;
  products: Array<{listingId:string;product:{id:string;nameEn:string;nameBn:string|null;model:string|null};title:string;condition:string;price:number;inStock:boolean;isPreorder:boolean}>;
};

export function PublicShopPage() {
  const params = useParams<{slug:string}>();
  const [shop,setShop] = useState<ShopData|null>(null);
  const [error,setError] = useState('');
  useEffect(() => {
    let active = true;
    apiRequest<ShopData>(`/shops/${encodeURIComponent(params.slug)}`)
      .then((data) => active && setShop(data))
      .catch((e:unknown) => active && setError(e instanceof Error ? e.message : 'Shop could not be loaded.'));
    return () => { active = false; };
  }, [params.slug]);
  if (error) return <main className="mx-auto max-w-4xl px-4 py-12"><p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p><Link className="mt-4 inline-block text-teal-700" href="/shops/nearby">Find nearby shops</Link></main>;
  if (!shop) return <main className="mx-auto max-w-4xl px-4 py-12 text-slate-500">Loading shop…</main>;
  const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  return <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8">
    <Link href="/shops/nearby" className="text-sm font-semibold text-teal-700">← Nearby shops</Link>
    <header className="rounded-3xl bg-slate-900 p-7 text-white"><p className="text-xs font-bold uppercase tracking-widest text-teal-300">Verified local business</p><h1 className="mt-2 text-3xl font-bold">{shop.name}</h1><p className="mt-1 text-slate-300">{shop.business.businessName}</p><div className="mt-4 flex flex-wrap gap-4 text-sm">{shop.business.businessPhone && <a href={`tel:${shop.business.businessPhone}`}>{shop.business.businessPhone}</a>}{shop.business.businessEmail && <a href={`mailto:${shop.business.businessEmail}`}>{shop.business.businessEmail}</a>}</div></header>
    <section className="grid gap-4 md:grid-cols-2">
      {shop.branches.map((branch) => <article key={branch.id} className="rounded-2xl border p-5"><div className="flex justify-between gap-3"><h2 className="font-bold">{branch.name}</h2><span className={`rounded-full px-2 py-1 text-xs font-semibold ${branch.isOpen?'bg-emerald-50 text-emerald-700':'bg-slate-100 text-slate-600'}`}>{branch.isOpen?'Open now':'Closed'}</span></div><p className="mt-2 text-sm text-slate-600">{branch.addressLine}, {branch.area}, {branch.district}</p><p className="mt-1 text-sm text-slate-600">{branch.deliveryAvailable?'Delivery available':'Delivery not available'}</p><h3 className="mt-4 text-sm font-semibold">Weekly opening hours (Bangladesh time)</h3><ul className="mt-2 space-y-1 text-sm">{days.map((day,index)=>{const h=branch.openingHours.find(x=>x.dayOfWeek===index);return <li key={day} className="flex justify-between gap-3"><span>{day}</span><span className="text-slate-600">{!h||h.isClosed?'Closed':`${h.opensAt} – ${h.closesAt}`}</span></li>;})}</ul>{branch.closures.length>0&&<div className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800"><strong>Temporary closure notice</strong>{branch.closures.map((c,i)=><p key={i}>{formatDhakaDateTime(c.startsAt)} – {formatDhakaDateTime(c.endsAt)}{c.reason? ` · ${c.reason}`:''}</p>)}</div>}<a className="mt-4 inline-block text-sm font-semibold text-teal-700" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${branch.latitude},${branch.longitude}`}>Get directions ↗</a></article>)}
    </section>
    <section><h2 className="text-xl font-bold">Products at this shop</h2>{shop.products.length===0?<p className="mt-3 text-sm text-slate-500">No public products available yet.</p>:<div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{shop.products.map((item)=><article key={item.listingId} className="rounded-xl border p-4"><h3 className="font-semibold">{item.product.nameEn}{item.product.nameBn? ` · ${item.product.nameBn}`:''}</h3><p className="mt-1 text-sm text-slate-500">{item.title} · {item.condition}</p><p className="mt-2 font-bold">৳{item.price.toLocaleString('en-BD')}</p><p className="mt-1 text-xs text-slate-500">{item.inStock?'In stock':item.isPreorder?'Preorder available':'Out of stock'}</p><Link className="mt-3 inline-block text-sm font-semibold text-teal-700" href={`/products/${item.product.id}`}>View product</Link></article>)}</div>}</section>
  </main>;
}
