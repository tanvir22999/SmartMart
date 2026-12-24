'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ApiError, apiRequest } from '../../lib/api-client';
import { authApi, OtpPurpose } from '../../lib/auth-seller';
import { useLocale } from '../i18n/LocaleProvider';

type CustomerProfileData = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  pendingEmail: string | null;
  pendingPhone: string | null;
  language: 'bn' | 'en';
  avatarFileId: string | null;
  avatarUrl: string | null;
  emailVerifiedAt: string | null;
  phoneVerifiedAt: string | null;
};

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function CustomerProfile() {
  const { locale, setLocale, messages } = useLocale();
  const [profile, setProfile] = useState<CustomerProfileData | null>(null);
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<File | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [contactTarget, setContactTarget] = useState('');
  const [contactPurpose, setContactPurpose] = useState<OtpPurpose | null>(null);
  const [otp, setOtp] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  // One contact-change request at a time: a second submit would hit the 60-second resend limit (429)
  // and wipe the success notice of the first. The ref closes the gap before the next render.
  const contactInFlight = useRef(false);
  const [contactBusy, setContactBusy] = useState<'email' | 'phone' | null>(null);

  const bn = locale === 'bn';
  const t = (bnText: string, enText: string) => bn ? bnText : enText;

  const loadProfile = async () => {
    const data = await apiRequest<CustomerProfileData>('/customer/profile');
    setProfile(data);
    setName(data.name);
    if (data.language !== locale) setLocale(data.language);
  };

  useEffect(() => {
    let active = true;
    apiRequest<CustomerProfileData>('/customer/profile')
      .then((data) => {
        if (!active) return;
        setProfile(data);
        setName(data.name);
        setLocale(data.language);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof ApiError ? err.message : t('প্রোফাইল লোড করা যায়নি।', 'Could not load your profile.'));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
    // Locale is set from the saved profile after the first request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (avatar && (!AVATAR_TYPES.includes(avatar.type) || avatar.size > MAX_AVATAR_BYTES)) {
      setError(t('ছবি JPEG, PNG বা WebP হতে হবে এবং ৫ MB-এর বেশি নয়।', 'Use a JPEG, PNG or WebP image no larger than 5 MB.'));
      return;
    }
    setSaving(true);
    try {
      let avatarFileId: string | null | undefined;
      if (avatar) {
        const upload = await apiRequest<{ fileId: string }>('/uploads', {
          method: 'POST',
          body: { mime: avatar.type, size: avatar.size },
        });
        await apiRequest(`/uploads/${upload.fileId}/content`, {
          method: 'PUT',
          body: avatar,
        });
        avatarFileId = upload.fileId;
      } else if (removeAvatar) {
        avatarFileId = null;
      }

      const updated = await apiRequest<CustomerProfileData>('/customer/profile', {
        method: 'PATCH',
        body: {
          name: name.trim(),
          language: locale,
          ...(avatarFileId !== undefined ? { avatarFileId } : {}),
        },
      });
      setProfile(updated);
      setAvatar(null);
      setRemoveAvatar(false);
      setNotice(t('প্রোফাইল সংরক্ষণ হয়েছে।', 'Profile saved.'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('প্রোফাইল সংরক্ষণ করা যায়নি।', 'Could not save your profile.'));
    } finally {
      setSaving(false);
    }
  };

  const requestEmailChange = async (event: React.FormEvent) => {
    event.preventDefault();
    if (contactInFlight.current) return;
    contactInFlight.current = true;
    setContactBusy('email');
    setError(null);
    setNotice(null);
    try {
      const result = await apiRequest<{ purpose: OtpPurpose; target: string; deliveryStatus: string }>(
        '/customer/profile/contact-change',
        { method: 'POST', body: { email: newEmail.trim() } },
      );
      setContactPurpose(result.purpose);
      setContactTarget(result.target);
      setOtp('');
      setNotice(result.deliveryStatus === 'FAILED'
        ? t('ইমেইল পাঠানো যায়নি। ৬০ সেকেন্ড পর OTP আবার পাঠাতে পারবেন।', 'Email delivery failed. You can resend the OTP after 60 seconds.')
        : t('নতুন ইমেইলে যাচাই কোড পাঠানো হয়েছে। যাচাই না হওয়া পর্যন্ত পুরোনো ইমেইল সক্রিয় থাকবে।', 'A verification code was sent to the new email. Your current email stays active until verification.'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('ইমেইল পরিবর্তনের অনুরোধ ব্যর্থ হয়েছে।', 'Could not request an email change.'));
    } finally {
      contactInFlight.current = false;
      setContactBusy(null);
    }
  };

  const requestPhoneChange = async (event: React.FormEvent) => {
    event.preventDefault();
    if (contactInFlight.current) return;
    contactInFlight.current = true;
    setContactBusy('phone');
    setError(null);
    setNotice(null);
    try {
      const result = await apiRequest<{ purpose: OtpPurpose; target: string; deliveryStatus: string }>(
        '/customer/profile/contact-change',
        { method: 'POST', body: { phone: newPhone.trim() } },
      );
      setContactPurpose(result.purpose);
      setContactTarget(result.target);
      setOtp('');
      setNotice(result.deliveryStatus === 'NOT_CONFIGURED'
        ? t('SMS provider এখনো configure করা হয়নি। OTP delivery চালু না হওয়া পর্যন্ত ফোন পরিবর্তন সম্পন্ন হবে না।', 'SMS delivery is not configured yet. Phone change cannot finish until the SMS provider is enabled.')
        : t('নতুন ফোন নম্বরে যাচাই কোড পাঠানো হয়েছে।', 'A verification code was sent to the new phone.'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('ফোন পরিবর্তনের অনুরোধ ব্যর্থ হয়েছে।', 'Could not request a phone change.'));
    } finally {
      contactInFlight.current = false;
      setContactBusy(null);
    }
  };

  const verifyContact = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!contactPurpose || !contactTarget) return;
    setError(null);
    setNotice(null);
    try {
      await authApi.verifyOtp({ purpose: contactPurpose, target: contactTarget, code: otp });
      setContactPurpose(null);
      setContactTarget('');
      setOtp('');
      await loadProfile();
      setNotice(t('নতুন যোগাযোগের তথ্য যাচাই ও সংরক্ষণ হয়েছে।', 'New contact information verified and saved.'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('যাচাই কোড সঠিক নয় বা মেয়াদ শেষ।', 'The verification code is invalid or expired.'));
    }
  };

  const resendContactOtp = async () => {
    if (!contactPurpose || !contactTarget) return;
    setError(null);
    try {
      const result = await authApi.resendOtp({ purpose: contactPurpose, target: contactTarget });
      setNotice(result.deliveryStatus === 'NOT_CONFIGURED'
        ? t('SMS provider configure করা হয়নি।', 'SMS delivery is not configured.')
        : result.message ?? t('নতুন OTP তৈরি হয়েছে।', 'A new OTP has been generated.'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('OTP আবার পাঠানো যায়নি।', 'Could not resend the OTP.'));
    }
  };

  if (loading) return <section className="mx-auto w-full max-w-3xl p-6" aria-busy="true">{messages.common.loading}</section>;
  if (!profile) return <section className="mx-auto w-full max-w-3xl p-6"><p role="alert">{error}</p></section>;

  return (
    <section className="mx-auto w-full max-w-3xl space-y-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">{t('আমার প্রোফাইল', 'My profile')}</h1>
          <p className="text-sm text-slate-600">{t('আপনার ব্যক্তিগত তথ্য ও যোগাযোগের পছন্দ পরিচালনা করুন।', 'Manage your personal information and contact preferences.')}</p>
        </div>
        <Link href="/account/addresses" className="inline-flex min-h-11 items-center rounded-xl border border-border px-4 text-sm font-semibold hover:bg-brand-50">
          {t('ডেলিভারি ঠিকানা', 'Delivery addresses')}
        </Link>
      </header>

      {error && <p role="alert" className="rounded-lg border border-red-300 p-3 text-sm">{error}</p>}
      {notice && <p role="status" className="rounded-lg border border-emerald-300 p-3 text-sm">{notice}</p>}

      <section className="rounded-xl border p-4 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold">{t('ব্যক্তিগত তথ্য', 'Personal information')}</h2>
        <form onSubmit={saveProfile} className="space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            {profile.avatarUrl
              ? <img src={profile.avatarUrl} alt={t('প্রোফাইল ছবি', 'Profile picture')} className="h-20 w-20 rounded-full border object-cover" />
              : <div aria-label={t('প্রোফাইল ছবি নেই', 'No profile picture')} className="flex h-20 w-20 items-center justify-center rounded-full bg-slate-100 text-2xl">👤</div>}
            <div className="min-w-0 flex-1">
              <label className="block text-sm font-medium" htmlFor="profile-avatar">{t('প্রোফাইল ছবি (JPEG, PNG, WebP; সর্বোচ্চ ৫ MB)', 'Profile picture (JPEG, PNG, WebP; max 5 MB)')}</label>
              <input id="profile-avatar" type="file" accept="image/jpeg,image/png,image/webp" className="mt-2 block w-full text-sm" onChange={(e) => { setAvatar(e.target.files?.[0] ?? null); setRemoveAvatar(false); }} />
              {profile.avatarFileId && <button type="button" className="mt-2 text-sm underline" onClick={() => { setAvatar(null); setRemoveAvatar(true); }}>{t('ছবি সরান', 'Remove picture')}</button>}
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-sm font-medium">{t('পূর্ণ নাম', 'Full name')}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required className="w-full rounded-lg border px-3 py-2" />
          </label>

          <div className="space-y-1">
            <label className="block text-sm font-medium" htmlFor="profile-language">{t('ভাষা পছন্দ', 'Language preference')}</label>
            <select id="profile-language" value={locale} onChange={(e) => setLocale(e.target.value as 'bn' | 'en')} className="w-full rounded-lg border px-3 py-2">
              <option value="bn">বাংলা</option>
              <option value="en">English</option>
            </select>
          </div>

          <button type="submit" disabled={saving} className="rounded-lg bg-slate-900 px-4 py-2 text-white disabled:opacity-50">
            {saving ? t('সংরক্ষণ হচ্ছে…', 'Saving…') : t('প্রোফাইল সংরক্ষণ', 'Save profile')}
          </button>
        </form>
      </section>

      <section className="rounded-xl border p-4 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold">{t('যোগাযোগের তথ্য', 'Contact information')}</h2>
        <dl className="grid gap-3 sm:grid-cols-2">
          <div><dt className="text-sm text-slate-500">Email</dt><dd className="break-all">{profile.email ?? '—'} · {profile.emailVerifiedAt ? t('যাচাইকৃত', 'Verified') : t('যাচাই বাকি', 'Verification pending')}</dd></div>
          <div><dt className="text-sm text-slate-500">{t('ফোন', 'Phone')}</dt><dd>{profile.phone ?? '—'} · {profile.phoneVerifiedAt ? t('যাচাইকৃত', 'Verified') : t('যাচাই বাকি', 'Verification pending')}</dd></div>
        </dl>
        {profile.pendingEmail && <p className="mt-3 text-sm">{t('যাচাইয়ের অপেক্ষায় ইমেইল:', 'Pending email:')} {profile.pendingEmail}</p>}
        {profile.pendingPhone && <p className="mt-1 text-sm">{t('যাচাইয়ের অপেক্ষায় ফোন:', 'Pending phone:')} {profile.pendingPhone}</p>}

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <form onSubmit={requestEmailChange} className="space-y-2">
            <label className="block text-sm font-medium" htmlFor="new-email">{t('নতুন ইমেইল', 'New email')}</label>
            <input id="new-email" type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required className="w-full rounded-lg border px-3 py-2" />
            <button type="submit" disabled={contactBusy !== null} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50">
              {contactBusy === 'email' ? t('পাঠানো হচ্ছে…', 'Sending…') : t('ইমেইল যাচাইয়ের অনুরোধ', 'Request email verification')}
            </button>
          </form>
          <form onSubmit={requestPhoneChange} className="space-y-2">
            <label className="block text-sm font-medium" htmlFor="new-phone">{t('নতুন বাংলাদেশি ফোন নম্বর', 'New Bangladesh phone number')}</label>
            <input id="new-phone" type="tel" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="01XXXXXXXXX" required pattern="(?:\+8801[3-9][0-9]{8}|01[3-9][0-9]{8})" title={t('01XXXXXXXXX বা +8801XXXXXXXXX ফরম্যাটে লিখুন', 'Use 01XXXXXXXXX or +8801XXXXXXXXX')} className="w-full rounded-lg border px-3 py-2" />
            <button type="submit" disabled={contactBusy !== null} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50">
              {contactBusy === 'phone' ? t('পাঠানো হচ্ছে…', 'Sending…') : t('ফোন যাচাইয়ের অনুরোধ', 'Request phone verification')}
            </button>
          </form>
        </div>

        {contactPurpose && (
          <form onSubmit={verifyContact} className="mt-5 space-y-2 rounded-lg bg-slate-50 p-4">
            <p className="text-sm">{t('যাচাই কোড পাঠানো হয়েছে:', 'Verification code sent to:')} <strong>{contactTarget}</strong></p>
            <label className="block text-sm font-medium" htmlFor="contact-otp">{t('৬ সংখ্যার যাচাই কোড', '6-digit verification code')}</label>
            <input id="contact-otp" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value)} required className="w-full rounded-lg border px-3 py-2 sm:max-w-xs" />
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">{t('যাচাই করুন', 'Verify')}</button>
              <button type="button" onClick={resendContactOtp} className="rounded-lg border px-3 py-2 text-sm">{t('OTP আবার পাঠান', 'Resend OTP')}</button>
            </div>
          </form>
        )}
      </section>
    </section>
  );
}
