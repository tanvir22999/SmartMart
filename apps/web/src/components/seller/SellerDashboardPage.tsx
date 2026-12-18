'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { SiteHeader } from '../common/SiteHeader';
import { useLocale } from '../i18n/LocaleProvider';
import { ApiError, apiRequest } from '../../lib/api-client';

type Dashboard = {
  profile: { businessName: string | null; status: string; rejectionReason: string | null };
  shops: number;
  branches: number;
  listings: { total: number; active: number; draft: number; inactive: number; archived: number };
  inventory: { records: number; onHand: number; reserved: number; available: number; lowStock: number; outOfStock: number };
  offlineSales30Days: {
    completedCount: number; voidedCount: number; completedAmount: number; voidedAmount: number;
    recent: Array<{ id: string; soldAt: string; totalAmount: number; branchName: string }>;
  };
  onlineOrders: { available: boolean; reason?: string };
  period: { from: string; to: string };
};

const money = (value: number, locale: 'bn' | 'en') =>
  new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en-BD', {
    style: 'currency', currency: 'BDT', maximumFractionDigits: 2,
  }).format(value);

export function SellerDashboardPage() {
  const { locale } = useLocale();
  const bn = locale === 'bn';
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiRequest<Dashboard>('/seller/business/dashboard')
      .then((result) => { if (active) setData(result); })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(cause instanceof ApiError ? cause.message : (bn ? 'ড্যাশবোর্ড লোড করা যায়নি।' : 'Could not load the dashboard.'));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [bn]);

  const label = (en: string, bangla: string) => bn ? bangla : en;
  const card = (title: string, value: string | number, detail: string, href?: string) => (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm" key={title}>
      <p className="text-sm font-medium text-muted-foreground">{title}</p>
      <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">{value}</p>
      <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
      {href && <Link href={href} className="mt-4 inline-flex min-h-9 items-center text-sm font-semibold text-brand-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700">{label('View details', 'বিস্তারিত দেখুন')}</Link>}
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas">
      <SiteHeader variant="seller" />
      <main id="page-content" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-700">{label('Seller workspace', 'বিক্রেতা কর্মক্ষেত্র')}</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">{label('Business overview', 'ব্যবসার সারসংক্ষেপ')}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{label('Operational data from your existing SmartMart records.', 'আপনার SmartMart রেকর্ড থেকে নেওয়া কার্যক্রমের তথ্য।')}</p>
          </div>
          {data && <span className="rounded-full border border-border bg-surface px-3 py-1.5 text-sm text-muted-foreground">{label('Last 30 days', 'গত ৩০ দিন')}</span>}
        </div>

        {loading && <div role="status" className="mt-8 rounded-xl border border-border bg-surface p-6 text-sm">{label('Loading dashboard…', 'ড্যাশবোর্ড লোড হচ্ছে…')}</div>}
        {!loading && error && <div role="alert" className="mt-8 rounded-xl border border-red-300 bg-red-50 p-5 text-sm text-red-900">{error}<button className="ml-3 font-semibold underline" onClick={() => window.location.reload()}>{label('Retry', 'আবার চেষ্টা করুন')}</button></div>}
        {!loading && data && <>
          <section aria-label={label('Business status', 'ব্যবসার অবস্থা')} className="mt-7 rounded-2xl border border-border bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="font-semibold">{data.profile.businessName ?? label('Business not registered', 'ব্যবসা নিবন্ধিত নয়')}</h2><p className="mt-1 text-sm text-muted-foreground">{label('Verification status', 'যাচাইয়ের অবস্থা')}: {data.profile.status}</p></div>
              <Link href="/onboarding" className="rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700">{label('Business verification', 'ব্যবসা যাচাই')}</Link>
            </div>
            {data.profile.rejectionReason && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{data.profile.rejectionReason}</p>}
          </section>

          <section aria-label={label('Key metrics', 'মূল পরিমাপ')} className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {card(label('Products', 'পণ্য'), data.listings.total, label(`${data.listings.active} active listings`, `${data.listings.active}টি সক্রিয় তালিকা`), '/seller/listings')}
            {card(label('Available stock', 'বিক্রয়যোগ্য মজুত'), data.inventory.available, label(`${data.inventory.reserved} reserved`, `${data.inventory.reserved}টি সংরক্ষিত`), '/seller/inventory')}
            {card(label('Low stock', 'কম মজুত'), data.inventory.lowStock, label(`${data.inventory.outOfStock} out of stock`, `${data.inventory.outOfStock}টি মজুত শেষ`), '/seller/inventory')}
            {card(label('Offline sales · 30 days', 'অফলাইন বিক্রি · ৩০ দিন'), money(data.offlineSales30Days.completedAmount, locale), label(`${data.offlineSales30Days.completedCount} completed sales`, `${data.offlineSales30Days.completedCount}টি সম্পন্ন বিক্রি`), '/seller/sales')}
          </section>

          <section className="mt-6 grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-border bg-surface p-5 lg:col-span-2">
              <h2 className="font-semibold">{label('Inventory health', 'ইনভেন্টরির অবস্থা')}</h2>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div><p className="text-xs text-muted-foreground">{label('On hand', 'মোট মজুত')}</p><p className="mt-1 text-xl font-semibold">{data.inventory.onHand}</p></div>
                <div><p className="text-xs text-muted-foreground">{label('Reserved', 'সংরক্ষিত')}</p><p className="mt-1 text-xl font-semibold">{data.inventory.reserved}</p></div>
                <div><p className="text-xs text-muted-foreground">{label('Available', 'বিক্রয়যোগ্য')}</p><p className="mt-1 text-xl font-semibold">{data.inventory.available}</p></div>
                <div><p className="text-xs text-muted-foreground">{label('Branches', 'শাখা')}</p><p className="mt-1 text-xl font-semibold">{data.branches}</p></div>
              </div>
            </div>
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5">
              <h2 className="font-semibold text-amber-950">{label('Online orders', 'অনলাইন অর্ডার')}</h2>
              <p className="mt-2 text-sm text-amber-900">{label('Online order metrics will appear when the checkout/order API is merged and available.', 'চেকআউট/অর্ডার API merge হলে অনলাইন অর্ডারের তথ্য এখানে দেখানো হবে।')}</p>
              <p className="mt-3 text-xs text-amber-800">{label('No estimated or placeholder figures are shown.', 'অনুমানভিত্তিক বা placeholder সংখ্যা দেখানো হয় না।')}</p>
            </div>
          </section>

          <section className="mt-6 rounded-2xl border border-border bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">{label('Recent offline sales', 'সাম্প্রতিক অফলাইন বিক্রি')}</h2><Link href="/seller/sales" className="text-sm font-semibold text-brand-700 underline-offset-4 hover:underline">{label('View sales history', 'বিক্রির ইতিহাস দেখুন')}</Link></div>
            {data.offlineSales30Days.recent.length === 0 ? <p className="mt-5 rounded-xl bg-canvas p-5 text-sm text-muted-foreground">{label('No completed offline sales in this period.', 'এই সময়ে কোনো সম্পন্ন অফলাইন বিক্রি নেই।')}</p> : <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm"><thead><tr className="border-b border-border text-muted-foreground"><th className="py-3 pr-4">{label('Date', 'তারিখ')}</th><th className="py-3 pr-4">{label('Branch', 'শাখা')}</th><th className="py-3 text-right">{label('Amount', 'পরিমাণ')}</th></tr></thead><tbody>{data.offlineSales30Days.recent.map((sale) => <tr key={sale.id} className="border-b border-border last:border-0"><td className="py-3 pr-4">{new Intl.DateTimeFormat(bn ? 'bn-BD' : 'en-BD', { dateStyle: 'medium', timeZone: 'Asia/Dhaka' }).format(new Date(sale.soldAt))}</td><td className="py-3 pr-4">{sale.branchName}</td><td className="py-3 text-right font-semibold">{money(sale.totalAmount, locale)}</td></tr>)}</tbody></table></div>}
          </section>
        </>}
      </main>
    </div>
  );
}
