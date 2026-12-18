'use client';

import React from 'react';
import Link from 'next/link';
import { LocaleProvider, useLocale } from '../../../components/i18n/LocaleProvider';
import { AccountSecurity } from '../../../components/auth/PasswordRecovery';

function Content() {
  const { locale, toggleLocale, messages } = useLocale();
  return (
    <main className="p-6 space-y-6">
      <header className="flex items-center justify-between border-b pb-3">
        <div className="flex items-center gap-4">
          <Link href="/">{messages.common.appName}</Link>
          <Link href="/account/profile" className="text-sm underline">{locale === 'bn' ? 'প্রোফাইল' : 'Profile'}</Link>
        </div>
        <button type="button" onClick={toggleLocale}>{messages.common.switchLang}</button>
      </header>
      <AccountSecurity locale={locale} />
    </main>
  );
}

export default function Page() {
  return (
    <LocaleProvider initialLocale="bn">
      <Content />
    </LocaleProvider>
  );
}
