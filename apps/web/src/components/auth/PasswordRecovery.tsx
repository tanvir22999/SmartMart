'use client';

import React, { useEffect, useState } from 'react';
import { ApiError, Locale } from '../../lib/api-client';
import { authApi, SessionInfo } from '../../lib/auth-seller';

const t = (locale: Locale, en: string, bn: string) => (locale === 'bn' ? bn : en);
const messageOf = (err: unknown, fallback: string) => (err instanceof ApiError ? err.message : fallback);

/** FR-CUS-003: request a reset code by email, then choose a new password with it. */
export function ForgotPasswordForm({ locale }: { locale: Locale }) {
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const request = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await authApi.forgotPassword(identifier.trim());
      setStep('reset');
    } catch (err) {
      setError(messageOf(err, t(locale, 'Something went wrong. Try again.', 'কিছু ভুল হয়েছে। আবার চেষ্টা করুন।')));
    } finally {
      setLoading(false);
    }
  };

  const reset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError(t(locale, 'The two passwords do not match.', 'দুটি পাসওয়ার্ড মেলেনি।'));
      return;
    }
    setLoading(true);
    try {
      await authApi.resetPassword({ identifier: identifier.trim(), code: code.trim(), newPassword: password });
      setStep('done');
    } catch (err) {
      setError(messageOf(err, t(locale, 'Something went wrong. Try again.', 'কিছু ভুল হয়েছে। আবার চেষ্টা করুন।')));
    } finally {
      setLoading(false);
    }
  };

  if (step === 'done') {
    return (
      <section className="space-y-3 max-w-md">
        <h1>{t(locale, 'Password reset', 'পাসওয়ার্ড রিসেট হয়েছে')}</h1>
        <p role="status">
          {t(locale, 'Your password was changed and all devices were signed out. Sign in with the new password.',
            'আপনার পাসওয়ার্ড বদলানো হয়েছে এবং সব ডিভাইস থেকে সাইন আউট করা হয়েছে। নতুন পাসওয়ার্ড দিয়ে সাইন ইন করুন।')}
        </p>
        <a href="/onboarding">{t(locale, 'Go to sign in', 'সাইন ইনে যান')}</a>
      </section>
    );
  }

  if (step === 'reset') {
    return (
      <form onSubmit={reset} className="space-y-3 max-w-md">
        <h1>{t(locale, 'Choose a new password', 'নতুন পাসওয়ার্ড দিন')}</h1>
        <p role="status">
          {t(locale, 'If an account matches, we emailed a 6-digit code. It is valid for 15 minutes and works once.',
            'অ্যাকাউন্ট মিললে আমরা ইমেইলে ৬ অঙ্কের কোড পাঠিয়েছি। কোডটি ১৫ মিনিট বৈধ এবং একবারই ব্যবহার করা যায়।')}
        </p>
        {error && <p role="alert">{error}</p>}
        <label className="block">
          <span>{t(locale, 'Reset code', 'রিসেট কোড')}</span>
          <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code"
            pattern="\d{6}" maxLength={6} required />
        </label>
        <label className="block">
          <span>{t(locale, 'New password (min 8 characters)', 'নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)')}</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password" minLength={8} maxLength={128} required />
        </label>
        <label className="block">
          <span>{t(locale, 'Repeat new password', 'নতুন পাসওয়ার্ড আবার দিন')}</span>
          <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password" minLength={8} maxLength={128} required />
        </label>
        <button type="submit" disabled={loading}>
          {loading ? t(locale, 'Saving…', 'সংরক্ষণ হচ্ছে…') : t(locale, 'Reset password', 'পাসওয়ার্ড রিসেট করুন')}
        </button>
        <button type="button" onClick={() => { setStep('request'); setError(null); }}>
          {t(locale, 'Request a new code', 'নতুন কোড চান')}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={request} className="space-y-3 max-w-md">
      <h1>{t(locale, 'Forgot your password?', 'পাসওয়ার্ড ভুলে গেছেন?')}</h1>
      <p>
        {t(locale, 'Enter the email address of your account. We will send a reset code to it.',
          'আপনার অ্যাকাউন্টের ইমেইল ঠিকানা দিন। আমরা সেখানে একটি রিসেট কোড পাঠাব।')}
      </p>
      {error && <p role="alert">{error}</p>}
      <label className="block">
        <span>{t(locale, 'Email address', 'ইমেইল ঠিকানা')}</span>
        <input type="email" value={identifier} onChange={(e) => setIdentifier(e.target.value)}
          autoComplete="email" required />
      </label>
      <button type="submit" disabled={loading}>
        {loading ? t(locale, 'Sending…', 'পাঠানো হচ্ছে…') : t(locale, 'Send reset code', 'রিসেট কোড পাঠান')}
      </button>
    </form>
  );
}

/** FR-CUS-003: change password and review or end signed-in devices. */
export function AccountSecurity({ locale }: { locale: Locale }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formOk, setFormOk] = useState<string | null>(null);
  const [sessions, setSessions] = useState<SessionInfo[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);

  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    let cancelled = false;
    authApi.listSessions()
      .then((res) => { if (!cancelled) { setSessions(res.items); setListError(null); } })
      .catch((err) => {
        if (!cancelled) setListError(messageOf(err, t(locale, 'Could not load your devices.', 'ডিভাইসের তালিকা লোড করা যায়নি।')));
      });
    return () => { cancelled = true; };
  }, [reloadKey, locale]);

  const change = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormOk(null);
    if (next !== confirm) {
      setFormError(t(locale, 'The two passwords do not match.', 'দুটি পাসওয়ার্ড মেলেনি।'));
      return;
    }
    setSaving(true);
    try {
      const res = await authApi.changePassword({ currentPassword: current, newPassword: next });
      setFormOk(t(locale,
        `Password changed. ${res.otherSessionsRevoked} other device(s) were signed out.`,
        `পাসওয়ার্ড বদলানো হয়েছে। অন্য ${res.otherSessionsRevoked}টি ডিভাইস সাইন আউট হয়েছে।`));
      setCurrent(''); setNext(''); setConfirm('');
      reload();
    } catch (err) {
      setFormError(messageOf(err, t(locale, 'Could not change the password.', 'পাসওয়ার্ড বদলানো যায়নি।')));
    } finally {
      setSaving(false);
    }
  };

  const revoke = async (id: string) => {
    setListError(null);
    try {
      await authApi.revokeSession(id);
      reload();
    } catch (err) {
      setListError(messageOf(err, t(locale, 'Could not sign out that device.', 'ডিভাইসটি সাইন আউট করা যায়নি।')));
    }
  };

  const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(locale === 'bn' ? 'bn-BD' : 'en-GB') : '—');

  return (
    <div className="space-y-8 max-w-xl">
      <form onSubmit={change} className="space-y-3">
        <h1>{t(locale, 'Account security', 'অ্যাকাউন্ট নিরাপত্তা')}</h1>
        <h2>{t(locale, 'Change password', 'পাসওয়ার্ড বদলান')}</h2>
        {formError && <p role="alert">{formError}</p>}
        {formOk && <p role="status">{formOk}</p>}
        <label className="block">
          <span>{t(locale, 'Current password', 'বর্তমান পাসওয়ার্ড')}</span>
          <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)}
            autoComplete="current-password" required />
        </label>
        <label className="block">
          <span>{t(locale, 'New password (min 8 characters)', 'নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)')}</span>
          <input type="password" value={next} onChange={(e) => setNext(e.target.value)}
            autoComplete="new-password" minLength={8} maxLength={128} required />
        </label>
        <label className="block">
          <span>{t(locale, 'Repeat new password', 'নতুন পাসওয়ার্ড আবার দিন')}</span>
          <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password" minLength={8} maxLength={128} required />
        </label>
        <button type="submit" disabled={saving}>
          {saving ? t(locale, 'Saving…', 'সংরক্ষণ হচ্ছে…') : t(locale, 'Change password', 'পাসওয়ার্ড বদলান')}
        </button>
      </form>

      <section aria-labelledby="sessions-title" className="space-y-3">
        <h2 id="sessions-title">{t(locale, 'Signed-in devices', 'সাইন ইন করা ডিভাইস')}</h2>
        {listError && <p role="alert">{listError}</p>}
        {sessions === null && !listError && <p role="status">{t(locale, 'Loading…', 'লোড হচ্ছে…')}</p>}
        {sessions?.length === 0 && <p>{t(locale, 'No active sessions.', 'কোনো সক্রিয় সেশন নেই।')}</p>}
        <ul className="space-y-2">
          {sessions?.map((s) => (
            <li key={s.id} className="flex items-start justify-between gap-3">
              <div>
                <strong>{s.userAgent ?? t(locale, 'Unknown device', 'অজানা ডিভাইস')}</strong>
                {s.current && <span> · {t(locale, 'This device', 'এই ডিভাইস')}</span>}
                <div>{t(locale, 'Signed in', 'সাইন ইন')}: {when(s.createdAt)} · {t(locale, 'Last active', 'সর্বশেষ সক্রিয়')}: {when(s.lastUsedAt)}</div>
              </div>
              {!s.current && (
                <button type="button" onClick={() => revoke(s.id)}>
                  {t(locale, 'Sign out', 'সাইন আউট')}
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
