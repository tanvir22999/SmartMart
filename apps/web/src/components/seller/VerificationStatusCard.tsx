'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ApiError, Locale } from '../../lib/api-client';
import { sellerApi } from '../../lib/auth-seller';

interface VerificationStatusCardProps {
  locale: Locale;
  messages: {
    common: Record<string, string>;
  };
}

export function VerificationStatusCard({
  locale,
  messages,
}: VerificationStatusCardProps) {
  const [status, setStatus] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await sellerApi.getVerificationStatus();
      setStatus(res?.status ?? 'UNSUBMITTED');
      setReason(res?.rejectionReason ?? null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : messages.common.required);
    } finally {
      setLoading(false);
    }
  }, [messages.common.required]);

  useEffect(() => {
    let active = true;
    sellerApi
      .getVerificationStatus()
      .then((res) => {
        if (!active) return;
        setStatus(res?.status ?? 'UNSUBMITTED');
        setReason(res?.rejectionReason ?? null);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : messages.common.required);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [messages.common.required]);

  if (loading) {
    return <p>{messages.common.loading}</p>;
  }

  return (
    <div className="border p-4 space-y-2 max-w-lg">
      <h3>
        {locale === 'bn'
          ? 'ভেরিফিকেশন স্ট্যাটাস'
          : 'Verification Status'}
      </h3>
      {error && <p role="alert">{error}</p>}
      {status && (
        <p>
          <strong>{locale === 'bn' ? 'অবস্থা:' : 'Status:'}</strong> {status}
        </p>
      )}
      {reason && (
        <p role="alert">
          <strong>{locale === 'bn' ? 'বাতিলের কারণ:' : 'Rejection Reason:'}</strong> {reason}
        </p>
      )}
      <button type="button" onClick={loadStatus}>
        {locale === 'bn' ? 'রিফ্রেশ করুন' : 'Refresh'}
      </button>
    </div>
  );
}
