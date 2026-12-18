'use client';

import React from 'react';
import Link from 'next/link';
import { LocaleProvider, useLocale } from '../../components/i18n/LocaleProvider';
import { ForgotPasswordForm } from '../../components/auth/PasswordRecovery';

function Content() {
  const { locale, toggleLocale, messages } = useLocale();
  return (
    <main className="p-6 space-y-6">
      <header className="flex items-center justify-between border-b pb-3">
        <Link href="/">{messages.common.appName}</Link>
        <button type="button" onClick={toggleLocale}>{messages.common.switchLang}</button>
      </header>
      <ForgotPasswordForm locale={locale} />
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
