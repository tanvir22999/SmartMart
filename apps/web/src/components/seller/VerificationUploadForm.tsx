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

const MAX_FILE_BYTES = 5 * 1024 * 1024;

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
  const [tinBin, setTinBin] = useState('');
  const [registrationNo, setRegistrationNo] = useState('');
  const [files, setFiles] = useState<Partial<Record<VerificationDocType, File>>>({});
  const [otherFiles, setOtherFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const documents = [
      ...SLOTS.flatMap((slot) =>
        files[slot.type] ? [{ type: slot.type, file: files[slot.type]! }] : [],
      ),
      ...otherFiles.map((file) => ({ type: 'OTHER' as const, file })),
    ];
    const missing = SLOTS.filter((slot) => slot.required && !files[slot.type]);
    if (!licenceNo.trim() || missing.length > 0 || documents.length > 8) {
      setError(
        locale === 'bn'
          ? 'ট্রেড লাইসেন্স নম্বর এবং সব প্রয়োজনীয় ফাইল দিন (সর্বোচ্চ ৮টি ডকুমেন্ট)'
          : 'Enter the trade licence number and all required files (maximum 8 documents)',
      );
      return;
    }

    setLoading(true);
    try {
      const res = await sellerApi.submitVerification({
        tradeLicenceNo: licenceNo.trim(),
        tinBin: tinBin.trim() || undefined,
        registrationNo: registrationNo.trim() || undefined,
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
      <label className="block">
        {locale === 'bn' ? 'টিআইএন / বিআইএন নম্বর (ঐচ্ছিক)' : 'TIN / BIN number (optional)'}
        <input type="text" value={tinBin} maxLength={40} onChange={(e) => setTinBin(e.target.value)} />
      </label>
      <label className="block">
        {locale === 'bn' ? 'ব্যবসা নিবন্ধন নম্বর (ঐচ্ছিক)' : 'Business registration number (optional)'}
        <input type="text" value={registrationNo} maxLength={60} onChange={(e) => setRegistrationNo(e.target.value)} />
      </label>
      {SLOTS.map((slot) => (
        <label key={slot.type} className="block">
          {locale === 'bn' ? slot.bn : slot.en}
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file && file.size > MAX_FILE_BYTES) {
                const next = { ...files };
                delete next[slot.type];
                setFiles(next);
                setError(locale === 'bn' ? 'প্রতিটি ফাইল সর্বোচ্চ ৫ MB হতে পারবে।' : 'Each file must be 5 MB or smaller.');
                e.target.value = '';
                return;
              }
              const next = { ...files, [slot.type]: file };
              if (Object.values(next).filter(Boolean).length + otherFiles.length > 8) {
                setError(locale === 'bn' ? 'সর্বোচ্চ ৮টি ডকুমেন্ট জমা দেওয়া যাবে।' : 'You can submit a maximum of 8 documents.');
                e.target.value = '';
                return;
              }
              setFiles(next);
            }}
            required={slot.required}
          />
          {files[slot.type] && (
            <span role="status" aria-live="polite" className="block text-sm text-slate-600">
              {locale === 'bn' ? 'নির্বাচিত ফাইল:' : 'Selected file:'} {files[slot.type]?.name}
            </span>
          )}
        </label>
      ))}
      <label className="block">
        {locale === 'bn' ? 'অন্যান্য সহায়ক ডকুমেন্ট (ঐচ্ছিক, সর্বোচ্চ ৮টি মোট)' : 'Other supporting documents (optional; maximum 8 documents total)'}
        <input
          type="file"
          multiple
          accept=".pdf,.jpg,.jpeg,.png,.webp"
          onChange={(e) => {
            const selected = Array.from(e.target.files ?? []);
            const available = 8 - Object.values(files).filter(Boolean).length;
            if (selected.some((file) => file.size > MAX_FILE_BYTES)) {
              setOtherFiles([]);
              setError(locale === 'bn' ? 'প্রতিটি ফাইল সর্বোচ্চ ৫ MB হতে পারবে।' : 'Each file must be 5 MB or smaller.');
              e.target.value = '';
              return;
            }
            if (selected.length > available) {
              setError(locale === 'bn' ? 'সর্বোচ্চ ৮টি ডকুমেন্ট জমা দেওয়া যাবে।' : 'You can submit a maximum of 8 documents.');
              e.target.value = '';
              return;
            }
            setOtherFiles(selected);
          }}
        />
        {otherFiles.length > 0 && <span>{otherFiles.map((file) => file.name).join(', ')}</span>}
      </label>
      <button type="submit" disabled={loading}>
        {loading ? messages.common.loading : messages.common.submit}
      </button>
    </form>
  );
}
