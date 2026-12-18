'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ApiError, apiRequest, tokenStore } from '../../lib/api-client';
import { useLocale } from '../i18n/LocaleProvider';
import { SiteHeader } from '../common/SiteHeader';
import { Button, Input } from '../ui/primitives';

type AdminLoginResult = {
  accessToken: string;
  user: { id: string; name: string; roles: string[] };
};
type MfaStatus = { enabled: boolean; setupRequired: boolean };

type Step = 'LOGIN' | 'SETUP' | 'VERIFY' | 'BACKUP';

export function AdminLoginPage() {
  const router = useRouter();
  const { locale } = useLocale();
  const bn = locale === 'bn';
  const [step, setStep] = useState<Step>('LOGIN');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [secret, setSecret] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const t = (en: string, bangla: string) => (bn ? bangla : en);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await apiRequest<AdminLoginResult>('/auth/login', {
        method: 'POST',
        body: { identifier, password },
      });
      if (!result.user.roles.includes('ADMIN')) {
        tokenStore.set(null);
        throw new Error(t('This account is not an administrator.', 'এই অ্যাকাউন্টটি অ্যাডমিন অ্যাকাউন্ট নয়।'));
      }
      tokenStore.set(result.accessToken);
      const status = await apiRequest<MfaStatus>('/admin/auth/mfa/status');
      if (status.enabled) {
        setStep('VERIFY');
      } else {
        const enrollment = await apiRequest<{ secret: string; otpauthUrl: string }>('/admin/auth/mfa/setup', {
          method: 'POST',
          body: { password },
        });
        setSecret(enrollment.secret);
        setStep('SETUP');
      }
    } catch (cause) {
      tokenStore.set(null);
      setError(cause instanceof ApiError ? cause.message : cause instanceof Error ? cause.message : t('Sign-in failed.', 'সাইন ইন করা যায়নি।'));
    } finally {
      setBusy(false);
    }
  }

  async function enableMfa(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await apiRequest<{ backupCodes: string[] }>('/admin/auth/mfa/enable', {
        method: 'POST',
        body: { code },
      });
      setBackupCodes(result.backupCodes);
      setStep('BACKUP');
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : t('Could not enable MFA.', 'MFA চালু করা যায়নি।'));
    } finally {
      setBusy(false);
    }
  }

  async function verifyMfa(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await apiRequest('/admin/auth/mfa/verify', { method: 'POST', body: { code } });
      router.replace('/admin/dashboard');
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : t('Authenticator verification failed.', 'অথেনটিকেটর যাচাই ব্যর্থ হয়েছে।'));
      setCode('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <SiteHeader variant="auth" />
      <main className="mx-auto flex min-h-[calc(100vh-80px)] max-w-xl items-center px-4 py-10">
        <section className="w-full space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <header className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-700">SmartMart · Admin</p>
            <h1 className="text-2xl font-extrabold text-slate-950">
              {t('Administrator sign-in', 'অ্যাডমিন সাইন ইন')}
            </h1>
            <p className="text-sm text-slate-600">
              {t('Admin access requires a password and an authenticator code. Sessions lock after 30 minutes of inactivity.', 'অ্যাডমিন ব্যবহারের জন্য পাসওয়ার্ড ও অথেনটিকেটর কোড প্রয়োজন। ৩০ মিনিট নিষ্ক্রিয় থাকলে সেশন লক হবে।')}
            </p>
          </header>

          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}

          {step === 'LOGIN' && (
            <form onSubmit={login} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-sm font-semibold">{t('Email or phone', 'ইমেইল অথবা ফোন')}</span>
                <Input value={identifier} onChange={(e) => setIdentifier(e.target.value)} required autoComplete="username" />
              </label>
              <label className="block space-y-1">
                <span className="text-sm font-semibold">{t('Password', 'পাসওয়ার্ড')}</span>
                <Input inputType="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
              </label>
              <Button type="submit" disabled={busy} className="w-full">
                {busy ? t('Signing in…', 'সাইন ইন হচ্ছে…') : t('Continue securely', 'নিরাপদে এগিয়ে যান')}
              </Button>
            </form>
          )}

          {step === 'SETUP' && (
            <form onSubmit={enableMfa} className="space-y-4">
              <div className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-950">
                <p className="font-bold">{t('Set up your authenticator app', 'অথেনটিকেটর অ্যাপ সেটআপ করুন')}</p>
                <p className="mt-2">{t('Add a new time-based one-time password account in Google Authenticator, Microsoft Authenticator, 1Password or a similar app. Enter this key manually:', 'Google Authenticator, Microsoft Authenticator, 1Password বা অনুরূপ অ্যাপে নতুন TOTP অ্যাকাউন্ট যোগ করুন। নিচের key ম্যানুয়ালি লিখুন:')}</p>
                <code className="mt-3 block select-all break-all rounded-lg bg-white p-3 text-base font-bold tracking-widest">{secret}</code>
                <p className="mt-2 text-xs">{t('The key is shown only during setup. Do not share it.', 'এই key শুধু সেটআপের সময় দেখানো হচ্ছে। কাউকে দেবেন না।')}</p>
              </div>
              <label className="block space-y-1">
                <span className="text-sm font-semibold">{t('Six-digit authenticator code', 'ছয় সংখ্যার অথেনটিকেটর কোড')}</span>
                <Input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/gu, '').slice(0, 6))} inputType="text" mask="numeric" placeholder="000000" required maxLength={6} />
              </label>
              <Button type="submit" disabled={busy || code.length !== 6} className="w-full">
                {busy ? t('Enabling…', 'চালু হচ্ছে…') : t('Enable MFA', 'MFA চালু করুন')}
              </Button>
            </form>
          )}

          {step === 'VERIFY' && (
            <form onSubmit={verifyMfa} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-sm font-semibold">{t('Authenticator or recovery code', 'অথেনটিকেটর অথবা রিকভারি কোড')}</span>
                <Input value={code} onChange={(e) => setCode(e.target.value.replace(/[^a-fA-F0-9]/gu, '').slice(0, 12))} required autoComplete="one-time-code" placeholder="000000" />
              </label>
              <Button type="submit" disabled={busy || (code.length !== 6 && code.length !== 12)} className="w-full">
                {busy ? t('Verifying…', 'যাচাই হচ্ছে…') : t('Verify and open dashboard', 'যাচাই করে ড্যাশবোর্ড খুলুন')}
              </Button>
            </form>
          )}

          {step === 'BACKUP' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                <p className="font-bold">{t('Save your recovery codes', 'রিকভারি কোডগুলো সংরক্ষণ করুন')}</p>
                <p className="mt-1">{t('Each code works once. They cannot be shown again after leaving this page.', 'প্রতিটি কোড একবার ব্যবহার করা যাবে। এই পেজ ছাড়লে আবার দেখা যাবে না।')}</p>
              </div>
              <div className="grid grid-cols-2 gap-2 rounded-xl border bg-slate-50 p-4">
                {backupCodes.map((item) => <code key={item} className="font-bold tracking-widest">{item}</code>)}
              </div>
              <Button type="button" className="w-full" onClick={() => router.replace('/admin/dashboard')}>
                {t('I saved the codes — open dashboard', 'কোডগুলো সংরক্ষণ করেছি — ড্যাশবোর্ড খুলুন')}
              </Button>
            </div>
          )}

          <p className="text-center text-sm text-slate-500">
            <Link href="/" className="font-semibold text-teal-800 underline">{t('Return to marketplace', 'মার্কেটপ্লেসে ফিরে যান')}</Link>
          </p>
        </section>
      </main>
    </div>
  );
}
