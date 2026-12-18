'use client';

import React, { useState } from 'react';
import { ApiError, Locale } from '../../lib/api-client';
import { mergeGuestCartToAccount } from '../../lib/cart';
import { authApi, OtpPurpose } from '../../lib/auth-seller';
import type { AppMessages } from '../i18n/LocaleProvider';

interface AuthFormsProps {
  locale: Locale;
  messages: AppMessages;
  onSuccess?: (mode: 'register' | 'verify' | 'login') => void;
}

export function RegisterForm({ locale, messages, onSuccess }: AuthFormsProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [deliveryWarning, setDeliveryWarning] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!ageConfirmed || !acceptTerms || !acceptPrivacy) {
      setError(locale === 'bn'
        ? '১৮ বছর বা তার বেশি বয়স নিশ্চিত করুন এবং শর্তাবলি ও গোপনীয়তা নীতি গ্রহণ করুন।'
        : 'Confirm that you are 18 or older and accept the Terms and Privacy Policy.');
      return;
    }
    setLoading(true);
    try {
      const result = await authApi.register({
        name,
        email,
        phone,
        password,
        ageConfirmed,
        acceptedTerms: acceptTerms,
        acceptedPrivacy: acceptPrivacy,
      });
      const notices: string[] = [];
      if (result.emailDeliveryStatus === 'FAILED') {
        notices.push(locale === 'bn'
          ? 'ইমেইল OTP পাঠানো যায়নি। Resend OTP ব্যবহার করুন।'
          : 'Email OTP could not be delivered. Use Resend OTP.');
      }
      if (result.phoneDeliveryStatus === 'NOT_CONFIGURED') {
        notices.push(locale === 'bn'
          ? 'ফোন OTP-এর SMS delivery এখনো configure করা হয়নি।'
          : 'Phone OTP SMS delivery is not configured yet.');
      } else if (result.phoneDeliveryStatus === 'DEV_LOG_ONLY') {
        notices.push(locale === 'bn'
          ? 'ফোন OTP শুধু development log-এ আছে; SMS পাঠানো হয়নি।'
          : 'Phone OTP is available only in development logs; no SMS was sent.');
      }
      setDeliveryWarning(notices.length ? notices.join(' ') : null);
      setDone(true);
      onSuccess?.('register');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : messages.common.required);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 max-w-md">
      <h2>{messages.auth.registerTitle}</h2>
      {error && <p role="alert">{error}</p>}
      {done && (
        <p>
          {locale === 'bn'
            ? 'রেজিস্ট্রেশন সম্পন্ন হয়েছে। অনুগ্রহ করে OTP যাচাই করুন।'
            : 'Registered successfully. Please verify your OTP.'}
        </p>
      )}
      {deliveryWarning && <p role="alert">{deliveryWarning}</p>}
      <input
        type="text"
        placeholder={messages.auth.name}
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />
      <input
        type="email"
        placeholder={messages.auth.email}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      <input
        type="tel"
        placeholder={messages.auth.phone}
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        required
      />
      <input
        type="password"
        placeholder={messages.auth.password}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        minLength={8}
        required
      />
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={ageConfirmed}
          onChange={(e) => setAgeConfirmed(e.target.checked)}
        />
        <span>{locale === 'bn' ? 'আমি নিশ্চিত করছি যে আমার বয়স ১৮ বছর বা তার বেশি।' : 'I confirm that I am 18 years or older.'}</span>
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={acceptTerms}
          onChange={(e) => setAcceptTerms(e.target.checked)}
        />
        <span>{locale === 'bn' ? 'আমি Terms and Conditions গ্রহণ করছি।' : 'I accept the Terms and Conditions.'}</span>
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={acceptPrivacy}
          onChange={(e) => setAcceptPrivacy(e.target.checked)}
        />
        <span>{locale === 'bn' ? 'আমি Privacy Policy গ্রহণ করছি।' : 'I accept the Privacy Policy.'}</span>
      </label>
      <button type="submit" disabled={loading}>
        {loading ? messages.common.loading : messages.common.submit}
      </button>
    </form>
  );
}

export function VerifyOtpForm({ locale, messages, onSuccess }: AuthFormsProps) {
  const [purpose, setPurpose] = useState<OtpPurpose>('EMAIL');
  const [target, setTarget] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);
  const [resentMessage, setResentMessage] = useState<string | null>(null);
  const [deliveryWarning, setDeliveryWarning] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResentMessage(null);
    setLoading(true);
    try {
      await authApi.verifyOtp({ purpose, target, code });
      setVerified(true);
      onSuccess?.('verify');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : messages.common.required);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!target.trim()) {
      setError(
        locale === 'bn'
          ? 'OTP পুনরায় পাঠাতে ইমেইল বা ফোন নম্বর দিন'
          : 'Enter an email or phone number to resend OTP',
      );
      return;
    }
    setError(null);
    setResentMessage(null);
    setDeliveryWarning(null);
    setResending(true);
    try {
      const res = await authApi.resendOtp({ purpose, target: target.trim() });
      setResentMessage(
        res?.message ||
          (locale === 'bn' ? 'নতুন OTP তৈরি হয়েছে।' : 'A new OTP has been generated.'),
      );
      if (res.deliveryStatus === 'FAILED') {
        setDeliveryWarning(locale === 'bn'
          ? 'ইমেইল OTP পাঠানো যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।'
          : 'Email OTP delivery failed. Please try again later.');
      } else if (res.deliveryStatus === 'NOT_CONFIGURED' || res.deliveryStatus === 'DEV_LOG_ONLY') {
        setDeliveryWarning(locale === 'bn'
          ? 'ফোন OTP SMS-এর মাধ্যমে পাঠানো হয়নি; SMS integration configure করা বাকি।'
          : 'Phone OTP was not sent by SMS; SMS integration is still pending.');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : messages.common.required);
    } finally {
      setResending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 max-w-md">
      <h2>{messages.auth.verifyTitle}</h2>
      {error && <p role="alert">{error}</p>}
      {resentMessage && <p>{resentMessage}</p>}
      {deliveryWarning && <p role="alert">{deliveryWarning}</p>}
      {verified && (
        <p>
          {locale === 'bn' ? 'অ্যাকাউন্ট যাচাই সফল হয়েছে।' : 'Account verified successfully.'}
        </p>
      )}
      <select
        value={purpose}
        onChange={(e) => setPurpose(e.target.value as OtpPurpose)}
      >
        <option value="EMAIL">EMAIL</option>
        <option value="PHONE">PHONE</option>
      </select>
      <input
        type="text"
        placeholder={purpose === 'EMAIL' ? messages.auth.email : messages.auth.phone}
        value={target}
        onChange={(e) => setTarget(e.target.value)}
        required
      />
      <input
        type="text"
        placeholder={messages.auth.otpCode}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        required
      />
      <div className="flex items-center gap-2">
        <button type="submit" disabled={loading || resending}>
          {loading ? messages.common.loading : messages.common.submit}
        </button>
        <button type="button" onClick={handleResend} disabled={loading || resending}>
          {resending
            ? messages.common.loading
            : locale === 'bn'
              ? 'OTP পুনরায় পাঠান'
              : 'Resend OTP'}
        </button>
      </div>
    </form>
  );
}

export function LoginForm({ locale, messages, onSuccess }: AuthFormsProps) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await authApi.login({ identifier, password });
      try { await mergeGuestCartToAccount(); } catch { /* Login remains successful if device storage is unavailable. */ }
      onSuccess?.('login');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : messages.common.required);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 max-w-md">
      <h2>{messages.auth.loginTitle}</h2>
      {error && <p role="alert">{error}</p>}
      <input
        type="text"
        placeholder={messages.auth.email}
        value={identifier}
        onChange={(e) => setIdentifier(e.target.value)}
        required
      />
      <input
        type="password"
        placeholder={messages.auth.password}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />
      <button type="submit" disabled={loading}>
        {loading ? messages.common.loading : messages.common.submit}
      </button>
      <p>
        <a href="/forgot-password">
          {locale === 'bn' ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot your password?'}
        </a>
      </p>
    </form>
  );
}
