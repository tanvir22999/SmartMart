'use client';

import { useEffect, useState } from 'react';
import { SiteHeader } from '../common/SiteHeader';
import { useLocale } from '../i18n/LocaleProvider';
import { apiRequest } from '../../lib/api-client';

type Sale = { id: string; status: 'COMPLETED' | 'VOIDED'; soldAt: string; totalAmount: number | string; branch: { name: string }; lines: Array<{ id: string; productName: string; sku: string; quantity: number | string; lineTotal: number | string }> };
type SalesResponse = { items: Sale[]; total: number; page: number; pageSize: number; totals: { completedCount: number; voidedCount: number; completedAmount: number; voidedAmount: number } };

export function SellerSalesPage() {
  const { locale } = useLocale();
  const bn = locale === 'bn';
  const [data, setData] = useState<SalesResponse | null>(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [product, setProduct] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const run = async () => {
      try {
        const params = new URLSearchParams({ page: String(page), pageSize: '20' });
        if (from) params.set('from', from);
        if (to) params.set('to', to);
        if (product.trim()) params.set('product', product.trim());
        const result = await apiRequest<SalesResponse>(`/seller/inventory/offline-sales?${params.toString()}`);
        if (active) setData(result);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : (bn ? 'বিক্রির তথ্য লোড করা যায়নি।' : 'Could not load sales.'));
      } finally { if (active) setLoading(false); }
    };
    void run();
    return () => { active = false; };
  }, [bn, from, to, product, page]);
  const money = (value: number | string) => new Intl.NumberFormat(bn ? 'bn-BD' : 'en-BD', { style: 'currency', currency: 'BDT' }).format(Number(value));
  const t = (en: string, bangla: string) => bn ? bangla : en;

  return <div className="min-h-screen bg-canvas"><SiteHeader variant="seller" /><main id="page-content" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
    <p className="text-sm font-semibold uppercase tracking-wider text-brand-700">{t('Seller workspace', 'বিক্রেতা কর্মক্ষেত্র')}</p>
    <h1 className="mt-2 text-3xl font-bold">{t('Offline sales history', 'অফলাইন বিক্রির ইতিহাস')}</h1>
    <p className="mt-2 text-sm text-muted-foreground">{t('Completed and voided sales recorded through your seller account.', 'আপনার বিক্রেতা অ্যাকাউন্ট থেকে রেকর্ড করা সম্পন্ন ও বাতিল বিক্রি।')}</p>
    <section aria-label={t('Sales filters', 'বিক্রির ফিল্টার')} className="mt-6 grid gap-3 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-4">
      <label className="text-sm">{t('From', 'শুরু')}<input type="date" value={from} onChange={e=>{setPage(1);setFrom(e.target.value)}} className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-surface px-3" /></label>
      <label className="text-sm">{t('To', 'শেষ')}<input type="date" value={to} onChange={e=>{setPage(1);setTo(e.target.value)}} className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-surface px-3" /></label>
      <label className="text-sm sm:col-span-2">{t('Product name', 'পণ্যের নাম')}<input value={product} onChange={e=>{setPage(1);setProduct(e.target.value)}} placeholder={t('Search product', 'পণ্য খুঁজুন')} className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-surface px-3" /></label>
    </section>
    {data && <section className="mt-4 grid gap-3 sm:grid-cols-3"><div className="rounded-xl border border-border bg-surface p-4"><p className="text-sm text-muted-foreground">{t('Completed sales', 'সম্পন্ন বিক্রি')}</p><p className="mt-1 text-2xl font-bold">{data.totals.completedCount}</p></div><div className="rounded-xl border border-border bg-surface p-4"><p className="text-sm text-muted-foreground">{t('Completed amount', 'সম্পন্ন বিক্রির পরিমাণ')}</p><p className="mt-1 text-2xl font-bold">{money(data.totals.completedAmount)}</p></div><div className="rounded-xl border border-border bg-surface p-4"><p className="text-sm text-muted-foreground">{t('Voided sales', 'বাতিল বিক্রি')}</p><p className="mt-1 text-2xl font-bold">{data.totals.voidedCount}</p></div></section>}
    {error && <p role="alert" className="mt-5 rounded-xl border border-red-300 bg-red-50 p-4 text-red-900">{error}</p>}
    <section className="mt-5 overflow-hidden rounded-2xl border border-border bg-surface">
      {loading ? <p role="status" className="p-6">{t('Loading sales…', 'বিক্রির তথ্য লোড হচ্ছে…')}</p> : !data?.items.length ? <p className="p-8 text-center text-sm text-muted-foreground">{t('No sales match these filters.', 'এই ফিল্টারে কোনো বিক্রি পাওয়া যায়নি।')}</p> : <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-canvas text-muted-foreground"><tr><th className="p-4">{t('Date', 'তারিখ')}</th><th className="p-4">{t('Branch', 'শাখা')}</th><th className="p-4">{t('Items', 'পণ্য')}</th><th className="p-4">{t('Status', 'অবস্থা')}</th><th className="p-4 text-right">{t('Total', 'মোট')}</th></tr></thead><tbody>{data.items.map(sale=><tr key={sale.id} className="border-t border-border align-top"><td className="p-4">{new Intl.DateTimeFormat(bn?'bn-BD':'en-BD',{dateStyle:'medium',timeZone:'Asia/Dhaka'}).format(new Date(sale.soldAt))}</td><td className="p-4">{sale.branch.name}</td><td className="p-4">{sale.lines.map(line=><div key={line.id}>{line.productName} <span className="text-muted-foreground">× {line.quantity}</span></div>)}</td><td className="p-4"><span className={sale.status==='COMPLETED'?'rounded-full bg-emerald-50 px-2 py-1 text-emerald-800':'rounded-full bg-slate-100 px-2 py-1 text-slate-700'}>{sale.status==='COMPLETED'?t('Completed','সম্পন্ন'):t('Voided','বাতিল')}</span></td><td className="p-4 text-right font-semibold">{money(sale.totalAmount)}</td></tr>)}</tbody></table></div>}
      {data && <div className="flex items-center justify-between border-t border-border p-4 text-sm"><span>{t('Showing page','পৃষ্ঠা')} {data.page} · {t('Total records','মোট রেকর্ড')} {data.total}</span><div className="flex gap-2"><button disabled={page<=1||loading} onClick={()=>setPage(p=>p-1)} className="min-h-10 rounded-lg border border-border px-3 disabled:opacity-40">{t('Previous','আগের')}</button><button disabled={page*data.pageSize>=data.total||loading} onClick={()=>setPage(p=>p+1)} className="min-h-10 rounded-lg border border-border px-3 disabled:opacity-40">{t('Next','পরের')}</button></div></div>}
    </section>
  </main></div>;
}
