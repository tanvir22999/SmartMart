'use client';

import React from 'react';
import Link from 'next/link';
import { LocaleProvider, useLocale } from '../../../components/i18n/LocaleProvider';
import { CustomerProfile } from '../../../components/customer/CustomerProfile';

function Content() {
  const { messages, toggleLocale } = useLocale();
  return (
    <>
      <header className="flex items-center justify-between border-b px-4 py-3 sm:px-6">
        <Link href="/" className="font-semibold">{messages.common.appName}</Link>
        <button type="button" onClick={toggleLocale} className="rounded-lg border px-3 py-2 text-sm">{messages.common.switchLang}</button>
      </header>
      <CustomerProfile />
    </>
  );
}

export default function Page() {
  return (
    <LocaleProvider initialLocale="bn">
      <Content />
    </LocaleProvider>
  );
}
