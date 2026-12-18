'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { apiRequest } from '../../lib/api-client';
import { normalizeListingMedia } from '../../lib/catalogue';
import { formatDhakaDateTime } from '../../lib/dhaka-time';
import { useLocale } from '../i18n/LocaleProvider';
import { formatPrice, useTr } from './CatalogueShell';

type ShopData = {
  id: string; name: string; slug: string;
  business: { businessName: string; businessPhone: string | null; businessEmail: string | null };
  branches: Array<{ id: string; name: string; addressLine: string; area: string; district: string; phone: string | null; latitude: number; longitude: number; deliveryAvailable: boolean; isOpen: boolean; openingHours: Array<{dayOfWeek:number;opensAt:string|null;closesAt:string|null;isClosed:boolean}>; closures: Array<{startsAt:string;endsAt:string;reason:string|null}> }>;
  products: Array<{listingId:string;product:{id:string;nameEn:string;nameBn:string|null;model:string|null};title:string;condition:string;price:number;inStock:boolean;isPreorder:boolean;media:Array<{id:string;type:'IMAGE'|'VIDEO_LINK';altText:string;videoUrl:string|null;url:string|null;sortOrder:number;isCover:boolean}>}>;
};

export function PublicShopPage() {
  const { locale, messages, toggleLocale } = useLocale();
  const tr = useTr();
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
  if (error) return <main className="mx-auto max-w-4xl px-4 py-12"><p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p><Link className="mt-4 inline-block text-teal-700" href="/shops/nearby">{tr('Find nearby shops', 'কাছের দোকান খুঁজুন')}</Link></main>;
  if (!shop) return <main className="mx-auto max-w-4xl px-4 py-12 text-slate-500">{tr('Loading shop…', 'দোকানের তথ্য লোড হচ্ছে…')}</main>;
  const days = locale === 'bn' ? ['রবিবার','সোমবার','মঙ্গলবার','বুধবার','বৃহস্পতিবার','শুক্রবার','শনিবার'] : ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  return <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8">
    <div className="flex items-center justify-between gap-3"><Link href="/shops/nearby" className="text-sm font-semibold text-teal-700">← {tr('Nearby shops', 'কাছের দোকান')}</Link><button type="button" onClick={toggleLocale} className="rounded-lg border px-3 py-2 text-sm font-semibold">{messages.common.switchLang}</button></div>
    <header className="rounded-3xl bg-slate-900 p-7 text-white"><p className="text-xs font-bold uppercase tracking-widest text-teal-300">{tr('Verified local business', 'যাচাইকৃত স্থানীয় ব্যবসা')}</p><h1 className="mt-2 text-3xl font-bold">{shop.name}</h1><p className="mt-1 text-slate-300">{shop.business.businessName}</p><div className="mt-4 flex flex-wrap gap-4 text-sm">{shop.business.businessPhone && <a href={`tel:${shop.business.businessPhone}`}>{shop.business.businessPhone}</a>}{shop.business.businessEmail && <a href={`mailto:${shop.business.businessEmail}`}>{shop.business.businessEmail}</a>}</div></header>
    <section className="grid gap-4 md:grid-cols-2">
      {shop.branches.map((branch) => <article key={branch.id} className="rounded-2xl border p-5"><div className="flex justify-between gap-3"><h2 className="font-bold">{branch.name}</h2><span className={`rounded-full px-2 py-1 text-xs font-semibold ${branch.isOpen?'bg-emerald-50 text-emerald-700':'bg-slate-100 text-slate-600'}`}>{branch.isOpen?tr('Open now', 'এখন খোলা'):tr('Closed', 'বন্ধ')}</span></div><p className="mt-2 text-sm text-slate-600">{branch.addressLine}, {branch.area}, {branch.district}</p><p className="mt-1 text-sm text-slate-600">{branch.deliveryAvailable?tr('Delivery available', 'হোম ডেলিভারি আছে'):tr('Delivery not available', 'হোম ডেলিভারি নেই')}</p><h3 className="mt-4 text-sm font-semibold">{tr('Weekly opening hours (Bangladesh time)', 'সাপ্তাহিক খোলার সময় (বাংলাদেশ সময়)')}</h3><ul className="mt-2 space-y-1 text-sm">{days.map((day,index)=>{const h=branch.openingHours.find(x=>x.dayOfWeek===index);return <li key={day} className="flex justify-between gap-3"><span>{day}</span><span className="text-slate-600">{!h||h.isClosed?tr('Closed', 'বন্ধ'):`${h.opensAt} – ${h.closesAt}`}</span></li>;})}</ul>{branch.closures.length>0&&<div className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800"><strong>{tr('Temporary closure notice', 'সাময়িক বন্ধের নোটিশ')}</strong>{branch.closures.map((c,i)=><p key={i}>{formatDhakaDateTime(c.startsAt, locale === 'bn' ? 'bn-BD' : 'en-BD')} – {formatDhakaDateTime(c.endsAt, locale === 'bn' ? 'bn-BD' : 'en-BD')}{c.reason? ` · ${c.reason}`:''}</p>)}</div>}<a className="mt-4 inline-block text-sm font-semibold text-teal-700" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${branch.latitude},${branch.longitude}`}>{tr('Get directions ↗', 'দিকনির্দেশনা ↗')}</a></article>)}
    </section>
    <section><h2 className="text-xl font-bold">{tr('Products at this shop', 'এই দোকানের পণ্য')}</h2>{shop.products.length===0?<p className="mt-3 text-sm text-slate-500">{tr('No public products available yet.', 'এখনো কোনো পণ্য প্রকাশ করা হয়নি।')}</p>:<div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{shop.products.map((item)=><article key={item.listingId} className="rounded-xl border bg-white p-4 shadow-sm">
        {normalizeListingMedia(item.media).filter((media)=>media.type==='IMAGE'&&media.url).length>0 && <div className="mb-3 grid grid-cols-3 gap-2">{normalizeListingMedia(item.media).filter((media)=>media.type==='IMAGE'&&media.url).slice(0,3).map((media)=><a key={media.id} href={media.url??'#'} target="_blank" rel="noreferrer" className="overflow-hidden rounded-lg border"><Image src={media.url!} alt={media.altText} width={160} height={120} unoptimized className="h-24 w-full object-cover" /></a>)}</div>}
        {normalizeListingMedia(item.media).filter((media)=>media.type==='VIDEO_LINK'&&media.videoUrl).map((media)=><a key={media.id} href={media.videoUrl!} target="_blank" rel="noreferrer" className="mb-2 block text-xs font-semibold text-teal-700 underline">{media.altText}</a>)}
        <h3 className="font-semibold">{locale === 'bn' && item.product.nameBn ? item.product.nameBn : item.product.nameEn}</h3><p className="mt-1 text-sm text-slate-500">{item.title} · {item.condition}</p><p className="mt-2 font-bold">{formatPrice(item.price, locale)}</p><p className="mt-1 text-xs text-slate-500">{item.inStock?tr('In stock', 'স্টকে আছে'):item.isPreorder?tr('Preorder available', 'প্রি-অর্ডার করা যাবে'):tr('Out of stock', 'স্টক নেই')}</p><Link className="mt-3 inline-block text-sm font-semibold text-teal-700" href={`/products/${item.product.id}`}>{tr('View product', 'পণ্য দেখুন')}</Link></article>)}</div>}</section>
  </main>;
}
