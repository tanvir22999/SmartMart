'use client';

import React, { useState } from 'react';
import { ApiError, Locale } from '../../lib/api-client';
import { sellerApi, VerificationDocumentInput } from '../../lib/auth-seller';
import type { AppMessages } from '../i18n/LocaleProvider';

interface VerificationUploadFormProps {
  locale: Locale;
  messages: AppMessages;
  onSuccess?: (result: unknown) => void;
}

const DOC_TYPES: Array<VerificationDocumentInput['docType']> = [
  'NID',
  'TRADE_LICENSE',
  'TIN',
  'OTHER',
];

let uploadKeyCounter = 0;

function makeUploadKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  uploadKeyCounter += 1;
  return `upload-${uploadKeyCounter}`;
}

export function VerificationUploadForm({
  locale,
  messages,
  onSuccess,
}: VerificationUploadFormProps) {
  const [docType, setDocType] =
    useState<VerificationDocumentInput['docType']>('NID');
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!file) {
      setError(
        locale === 'bn'
          ? 'অনুগ্রহ করে একটি ডকুমেন্ট ফাইল নির্বাচন করুন'
          : 'Please select a document file',
      );
      return;
    }

    setLoading(true);
    try {
      const res = await sellerApi.uploadVerificationDocuments(
        [{ docType, file }],
        makeUploadKey(),
      );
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
      <select
        aria-label={locale === 'bn' ? 'ডকুমেন্টের ধরন' : 'Document type'}
        value={docType}
        onChange={(e) =>
          setDocType(e.target.value as VerificationDocumentInput['docType'])
        }
      >
        {DOC_TYPES.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
      <input
        type="file"
        accept=".pdf,.jpg,.jpeg,.png"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        required
      />
      <button type="submit" disabled={loading}>
        {loading ? messages.common.loading : messages.common.submit}
      </button>
    </form>
  );
}
