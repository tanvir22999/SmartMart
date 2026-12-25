'use client';

import React, { useState } from 'react';
import { LocaleProvider, useLocale } from '../../components/i18n/LocaleProvider';
import {
  RegisterForm,
  VerifyOtpForm,
  LoginForm,
} from '../../components/auth/AuthForms';
import { BusinessRegistrationForm } from '../../components/seller/BusinessRegistrationForm';
import { VerificationUploadForm } from '../../components/seller/VerificationUploadForm';
import { VerificationReviewQueue } from '../../components/admin/VerificationReviewQueue';

type TabKey = 'auth' | 'business' | 'upload' | 'admin';

function OnboardingWorkspace() {
  const { locale, toggleLocale, messages } = useLocale();
  const [tab, setTab] = useState<TabKey>('auth');

  return (
    <main className="p-6 space-y-6">
      <header className="flex items-center justify-between border-b pb-3">
        <h1>{messages.common.appName}</h1>
        <button type="button" onClick={toggleLocale}>
          {messages.common.switchLang}
        </button>
      </header>

      <nav className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setTab('auth')}>
          {locale === 'bn' ? 'অ্যাকাউন্ট / লগইন' : 'Auth'}
        </button>
        <button type="button" onClick={() => setTab('business')}>
          {locale === 'bn' ? 'ব্যবসা নিবন্ধন' : 'Business'}
        </button>
        <button type="button" onClick={() => setTab('upload')}>
          {locale === 'bn' ? 'ডকুমেন্ট আপলোড' : 'Upload Docs'}
        </button>
        <button type="button" onClick={() => setTab('admin')}>
          {locale === 'bn' ? 'অ্যাডমিন রিভিউ' : 'Admin Review'}
        </button>
      </nav>

      {tab === 'auth' && (
        <section className="grid gap-6 md:grid-cols-3">
          <RegisterForm locale={locale} messages={messages} />
          <VerifyOtpForm locale={locale} messages={messages} />
          <LoginForm locale={locale} messages={messages} />
        </section>
      )}

      {tab === 'business' && (
        <section>
          <BusinessRegistrationForm locale={locale} messages={messages} />
        </section>
      )}

      {tab === 'upload' && (
        <section>
          <VerificationUploadForm locale={locale} messages={messages} />
        </section>
      )}

      {tab === 'admin' && (
        <section>
          <VerificationReviewQueue locale={locale} messages={messages} />
        </section>
      )}
    </main>
  );
}

export default function OnboardingPage() {
  return (
    <LocaleProvider initialLocale="bn">
      <OnboardingWorkspace />
    </LocaleProvider>
  );
}
