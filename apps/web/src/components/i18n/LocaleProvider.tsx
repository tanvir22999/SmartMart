'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import enMessages from '../../../messages/en.json';
import bnMessages from '../../../messages/bn.json';
import { Locale, localeStore } from '../../lib/api-client';

export type AppMessages = typeof enMessages & Record<string, unknown>;

interface LocaleContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  messages: AppMessages;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({
  initialLocale = 'bn',
  children,
}: {
  initialLocale?: Locale;
  children: React.ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  useEffect(() => {
    localeStore.set(locale);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    localeStore.set(next);
  };

  const toggleLocale = () => {
    setLocale(locale === 'bn' ? 'en' : 'bn');
  };

  const messages: AppMessages = locale === 'bn' ? bnMessages : enMessages;

  return (
    <LocaleContext.Provider value={{ locale, setLocale, toggleLocale, messages }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    throw new Error('useLocale must be used within LocaleProvider');
  }
  return ctx;
}
