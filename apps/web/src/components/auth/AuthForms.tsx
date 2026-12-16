'use client';

import React, { useState } from 'react';
import { ApiError, Locale } from '../../lib/api-client';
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
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!acceptTerms) {
      setError(locale === 'bn' ? 'শর্তাবলি গ্রহণ করা আবশ্যক' : 'Please accept the terms');
      return;
    }
    setLoading(true);
    try {
      await authApi.register({
        name,
        email,
        phone,
        password,
        ageConfirmed: acceptTerms,
        acceptedTerms: acceptTerms,
        acceptedPrivacy: acceptTerms,
      });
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
          checked={acceptTerms}
          onChange={(e) => setAcceptTerms(e.target.checked)}
        />
        <span>{messages.auth.acceptTerms}</span>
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
    setResending(true);
    try {
      const res = await authApi.resendOtp({ purpose, target: target.trim() });
      setResentMessage(
        res?.message ||
          (locale === 'bn' ? 'নতুন OTP পাঠানো হয়েছে।' : 'A new OTP has been sent.'),
      );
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

export function LoginForm({ messages, onSuccess }: AuthFormsProps) {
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
    </form>
  );
}
