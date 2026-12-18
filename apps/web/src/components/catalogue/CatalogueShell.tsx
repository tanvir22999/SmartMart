'use client';

import Link from 'next/link';
import React from 'react';
import type { Locale } from '../../lib/api-client';
import { LocaleProvider, useLocale } from '../i18n/LocaleProvider';

/** Picks the Bangla or English text for the active language. */
export function useTr() {
  const { locale } = useLocale();
  return (en: string, bn: string) => (locale === 'bn' ? bn : en);
}

export function formatPrice(value: number, locale: 'bn' | 'en') {
  return `৳${new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en-BD', { maximumFractionDigits: 2 }).format(value)}`;
}

function Header() {
  const { toggleLocale, messages } = useLocale();
  const tr = useTr();
  return (
    <header className="border-b border-slate-100 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 lg:px-8">
        <Link href="/" className="text-lg font-extrabold text-[#102b52]">
          Smart<span className="text-blue-600">Mart</span>
        </Link>
        <nav className="flex items-center gap-4 text-sm font-semibold text-slate-600">
          <Link href="/search" className="hover:text-blue-700">{tr('Products', 'পণ্য')}</Link>
          <Link href="/account/profile" className="hover:text-blue-700">{tr('My account', 'আমার অ্যাকাউন্ট')}</Link>
          <Link href="/seller/listings" className="hover:text-blue-700">{tr('My listings', 'আমার তালিকা')}</Link>
          <Link href="/seller/inventory" className="hover:text-blue-700">{tr('Inventory', 'ইনভেন্টরি')}</Link>
          <button type="button" onClick={toggleLocale} className="rounded-lg border border-slate-200 px-3 py-1">
            {messages.common.switchLang}
          </button>
        </nav>
      </div>
    </header>
  );
}

export function CatalogueShell({ children, initialLocale }: { children: React.ReactNode; initialLocale?: Locale }) {
  return (
    <LocaleProvider initialLocale={initialLocale}>
      <div className="min-h-screen bg-[#f7f9fc] text-slate-800">
        <Header />
        <main className="mx-auto max-w-7xl px-4 py-6 lg:px-8">{children}</main>
      </div>
    </LocaleProvider>
  );
}

export function StatePanel({ kind, children }: { kind: 'loading' | 'empty' | 'error'; children: React.ReactNode }) {
  const style =
    kind === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-dashed border-slate-300 bg-white text-slate-600';
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className={`rounded-2xl border p-8 text-center text-sm ${style}`}>
      {children}
    </div>
  );
}
