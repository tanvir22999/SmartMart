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
  const { messages } = useLocale();
  const t = messages.admin;
  const [step, setStep] = useState<Step>('LOGIN');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [secret, setSecret] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');


  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await apiRequest<AdminLoginResult>('/admin/auth/login', {
        method: 'POST',
        body: { identifier, password },
      });
      if (!result.user.roles.includes('ADMIN')) {
        tokenStore.set(null);
        throw new Error(t.adminNotAdministrator);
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
      setError(cause instanceof ApiError ? cause.message : cause instanceof Error ? cause.message : t.adminSignInFailed);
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
      setError(cause instanceof ApiError ? cause.message : t.mfaCouldNotEnable);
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
      setError(cause instanceof ApiError ? cause.message : t.mfaVerificationFailed);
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
              {t.adminLoginTitle}
            </h1>
            <p className="text-sm text-slate-600">
              {t.adminLoginDescription}
            </p>
          </header>

          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}

          {step === 'LOGIN' && (
            <form onSubmit={login} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-sm font-semibold">{t.adminEmailOrPhone}</span>
                <Input value={identifier} onChange={(e) => setIdentifier(e.target.value)} required autoComplete="username" />
              </label>
              <label className="block space-y-1">
                <span className="text-sm font-semibold">{t.adminPassword}</span>
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
              </label>
              <Button type="submit" disabled={busy} className="w-full">
                {busy ? t.adminSigningIn : t.adminContinue}
              </Button>
            </form>
          )}

          {step === 'SETUP' && (
            <form onSubmit={enableMfa} className="space-y-4">
              <div className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-950">
                <p className="font-bold">{t.mfaSetupTitle}</p>
                <p className="mt-2">{t.mfaSetupInstructions}</p>
                <code className="mt-3 block select-all break-all rounded-lg bg-white p-3 text-base font-bold tracking-widest">{secret}</code>
                <p className="mt-2 text-xs">{t.mfaKeyShown}</p>
              </div>
              <label className="block space-y-1">
                <span className="text-sm font-semibold">{t.mfaSixDigitCode}</span>
                <Input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/gu, '').slice(0, 6))} type="text" placeholder="000000" required maxLength={6} />
              </label>
              <Button type="submit" disabled={busy || code.length !== 6} className="w-full">
                {busy ? t.mfaEnabling : t.mfaEnable}
              </Button>
            </form>
          )}

          {step === 'VERIFY' && (
            <form onSubmit={verifyMfa} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-sm font-semibold">{t.mfaAuthenticatorRecovery}</span>
                <Input value={code} onChange={(e) => setCode(e.target.value.replace(/[^a-fA-F0-9]/gu, '').slice(0, 12))} required autoComplete="one-time-code" placeholder="000000" />
              </label>
              <Button type="submit" disabled={busy || (code.length !== 6 && code.length !== 12)} className="w-full">
                {busy ? t.mfaVerifying : t.mfaVerifyAndOpen}
              </Button>
            </form>
          )}

          {step === 'BACKUP' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                <p className="font-bold">{t.mfaSaveRecovery}</p>
                <p className="mt-1">{t.mfaRecoveryOneTime}</p>
              </div>
              <div className="grid grid-cols-2 gap-2 rounded-xl border bg-slate-50 p-4">
                {backupCodes.map((item) => <code key={item} className="font-bold tracking-widest">{item}</code>)}
              </div>
              <Button type="button" className="w-full" onClick={() => router.replace('/admin/dashboard')}>
                {t.mfaContinueToDashboard}
              </Button>
            </div>
          )}

          <p className="text-center text-sm text-slate-500">
            <Link href="/" className="font-semibold text-teal-800 underline">{t.returnMarketplace}</Link>
          </p>
        </section>
      </main>
    </div>
  );
}
