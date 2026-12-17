'use client';

import React, { useState } from 'react';
import { ApiError, Locale } from '../../lib/api-client';
import { sellerApi, VerificationDocType } from '../../lib/auth-seller';
import type { AppMessages } from '../i18n/LocaleProvider';

interface VerificationUploadFormProps {
  locale: Locale;
  messages: AppMessages;
  onSuccess?: (result: unknown) => void;
}

const SLOTS: Array<{
  type: VerificationDocType;
  bn: string;
  en: string;
  required: boolean;
}> = [
  { type: 'TRADE_LICENCE', bn: 'ট্রেড লাইসেন্স', en: 'Trade licence', required: true },
  { type: 'OWNER_NID', bn: 'মালিকের এনআইডি', en: 'Owner NID', required: true },
  { type: 'SHOP_PHOTO', bn: 'দোকানের ছবি', en: 'Shop photo', required: true },
  { type: 'TIN_BIN', bn: 'টিআইএন / বিআইএন (ঐচ্ছিক)', en: 'TIN / BIN (optional)', required: false },
];

export function VerificationUploadForm({
  locale,
  messages,
  onSuccess,
}: VerificationUploadFormProps) {
  const [licenceNo, setLicenceNo] = useState('');
  const [files, setFiles] = useState<Partial<Record<VerificationDocType, File>>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const documents = SLOTS.flatMap((slot) =>
      files[slot.type] ? [{ type: slot.type, file: files[slot.type]! }] : [],
    );
    const missing = SLOTS.filter((slot) => slot.required && !files[slot.type]);
    if (!licenceNo.trim() || missing.length > 0) {
      setError(
        locale === 'bn'
          ? 'ট্রেড লাইসেন্স নম্বর এবং সব প্রয়োজনীয় ফাইল দিন'
          : 'Enter the trade licence number and all required files',
      );
      return;
    }

    setLoading(true);
    try {
      const res = await sellerApi.submitVerification({
        tradeLicenceNo: licenceNo.trim(),
        documents,
      });
      setSubmitted(true);
      onSuccess?.(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : messages.common.required);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 max-w-lg">
      <h2>
        {locale === 'bn'
          ? 'ভেরিফিকেশন ডকুমেন্ট আপলোড'
          : 'Upload Verification Documents'}
      </h2>
      {error && <p role="alert">{error}</p>}
      {submitted && (
        <p>
          {locale === 'bn'
            ? 'ডকুমেন্ট জমা দেওয়া হয়েছে। যাচাইয়ের জন্য অপেক্ষমান।'
            : 'Documents uploaded. Pending verification review.'}
        </p>
      )}
      <label className="block">
        {locale === 'bn' ? 'ট্রেড লাইসেন্স নম্বর' : 'Trade licence number'}
        <input
          type="text"
          value={licenceNo}
          maxLength={60}
          onChange={(e) => setLicenceNo(e.target.value)}
          required
        />
      </label>
      {SLOTS.map((slot) => (
        <label key={slot.type} className="block">
          {locale === 'bn' ? slot.bn : slot.en}
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              setFiles((prev) => ({ ...prev, [slot.type]: file }));
            }}
            required={slot.required}
          />
        </label>
      ))}
      <button type="submit" disabled={loading}>
        {loading ? messages.common.loading : messages.common.submit}
      </button>
    </form>
  );
}
