'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ApiError, apiRequest } from '../../lib/api-client';
import { useLocale } from '../i18n/LocaleProvider';
import { SiteHeader } from '../common/SiteHeader';
import { Button, Card, Input, PageContainer } from '../ui/primitives';

type DashboardData = {
  period: { from: string; to: string };
  customers: { total: number };
  sellers: {
    total: number;
    verified: number;
    activeLast30Days: number;
    inactive: number;
    premium: number | null;
  };
  products: { total: number; available: number };
  orders: null | { total?: number; completed?: number; cancelled?: number };
  revenue: null | { platform?: number; subscriptions?: number };
  paymentTransactions: null | number;
  reportedProducts: null | number;
  complaints: null | number;
  unavailableMetrics: string[];
};

function formatCount(value: number, locale: 'bn' | 'en') {
  return new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en-US').format(value);
}

function formatDate(value: string, locale: 'bn' | 'en') {
  return new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', {
    dateStyle: 'medium',
    timeZone: 'Asia/Dhaka',
  }).format(new Date(value));
}

export function AdminDashboardPage() {
  const { locale, messages } = useLocale();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const signInRequired = messages.admin.signInRequired;

  useEffect(() => {
    let active = true;
    apiRequest<DashboardData>('/admin/dashboard')
      .then((result) => {
        if (!active) return;
        setData(result);
        setError('');
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setData(null);
        setError(cause instanceof ApiError ? cause.message : signInRequired);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [signInRequired]);

  async function load(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const query = new URLSearchParams();
      if (from) query.set('from', from);
      if (to) query.set('to', to);
      const suffix = query.size > 0 ? `?${query.toString()}` : '';
      const result = await apiRequest<DashboardData>(`/admin/dashboard${suffix}`);
      setData(result);
    } catch (cause) {
      setData(null);
      setError(cause instanceof ApiError ? cause.message : signInRequired);
    } finally {
      setLoading(false);
    }
  }

  const t = messages.admin;
  const cards: Array<{ key: string; value: number | null | undefined; description?: string }> = [
    { key: t.customers, value: data?.customers.total },
    { key: t.sellers, value: data?.sellers.total, description: `${t.verifiedSellers}: ${data ? formatCount(data.sellers.verified, locale) : '—'}` },
    { key: t.activeSellers, value: data?.sellers.activeLast30Days },
    { key: t.inactiveSellers, value: data?.sellers.inactive },
    { key: t.products, value: data?.products.total },
    { key: t.availableProducts, value: data?.products.available },
    { key: t.paymentTransactions, value: data?.paymentTransactions },
    { key: t.reportedProducts, value: data?.reportedProducts },
    { key: t.complaints, value: data?.complaints },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader variant="admin" />
      <main id="page-content">
        <PageContainer className="space-y-6 py-8">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">SmartMart · Admin</p>
              <h1 className="mt-2 text-3xl font-extrabold text-brand-950">{t.dashboardTitle}</h1>
              <p className="mt-2 text-sm text-muted">{t.dashboardPeriod}</p>
              {data && (
                <p className="mt-1 text-xs text-muted">
                  {formatDate(data.period.from, locale)} – {formatDate(data.period.to, locale)}
                </p>
              )}
            </div>
            <Link href="/admin/catalogue" className="inline-flex min-h-11 items-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold">
              {messages.common.navAdminCatalogue}
            </Link>
          </header>

          <form
            className="grid gap-3 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
            onSubmit={load}
            data-admin-dashboard-filter
          >
            <label className="space-y-1 text-sm font-semibold">
              <span>{t.from}</span>
              <Input type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} />
            </label>
            <label className="space-y-1 text-sm font-semibold">
              <span>{t.to}</span>
              <Input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} />
            </label>
            <Button type="submit" disabled={loading || Boolean(from && to && from > to)}>{t.apply}</Button>
          </form>

          {error && (
            <Card className="space-y-3 border-danger-200 bg-danger-50 p-4">
              <p role="alert" className="text-sm text-danger-800">{error}</p>
              <Link href="/admin/login" className="inline-flex min-h-11 items-center font-semibold text-danger-900 underline">{t.signInRequired}</Link>
              <div>
                <Button variant="secondary" size="sm" onClick={() => {
                  const form = document.querySelector<HTMLFormElement>('[data-admin-dashboard-filter]');
                  form?.requestSubmit();
                }}>{t.retry}</Button>
              </div>
            </Card>
          )}

          {loading && <p role="status" className="text-sm text-muted">{t.loading}</p>}

          {data && (
            <>
              <section aria-label={t.dashboardTitle} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {cards.filter((card) => card.value !== null && card.value !== undefined).map((card) => (
                  <Card key={card.key} className="space-y-3 p-5">
                    <p className="text-sm font-semibold text-muted">{card.key}</p>
                    <p className="text-3xl font-extrabold tabular-nums text-brand-950">{formatCount(card.value!, locale)}</p>
                    {card.description && <p className="text-xs text-muted">{card.description}</p>}
                  </Card>
                ))}
              </section>
              <p className="text-xs text-muted">{t.unavailableMetrics}</p>
            </>
          )}
        </PageContainer>
      </main>
    </div>
  );
}
