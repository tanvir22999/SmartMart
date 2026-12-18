'use client';

import React from 'react';
import type { Locale } from '../../lib/api-client';
import { LocaleProvider, useLocale } from '../i18n/LocaleProvider';
import { SiteHeader } from '../common/SiteHeader';
import { Feedback } from '../ui/primitives';

/** Picks the Bangla or English text for the active language. */
export function useTr() {
  const { locale } = useLocale();
  return (en: string, bn: string) => (locale === 'bn' ? bn : en);
}

export function formatPrice(value: number, locale: 'bn' | 'en') {
  return `৳${new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en-BD', { maximumFractionDigits: 2 }).format(value)}`;
}

export function CatalogueShell({
  children,
  initialLocale,
  variant = 'marketplace',
}: {
  children: React.ReactNode;
  initialLocale?: Locale;
  variant?: 'marketplace' | 'seller' | 'auth' | 'admin';
}) {
  return (
    <LocaleProvider initialLocale={initialLocale}>
      <div className="min-h-screen bg-background text-foreground">
        <SiteHeader variant={variant} />
        <main id="page-content" className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </LocaleProvider>
  );
}

export function StatePanel({ kind, children }: { kind: 'loading' | 'empty' | 'error'; children: React.ReactNode }) {
  const feedbackKind = kind === 'loading' ? 'loading' : kind;
  return (
    <Feedback kind={feedbackKind} className="text-center">
      {children}
    </Feedback>
  );
}
