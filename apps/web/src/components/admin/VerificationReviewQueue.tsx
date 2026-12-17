'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ApiError, Locale } from '../../lib/api-client';
import { adminApi, AdminVerificationSubmission } from '../../lib/auth-seller';
import type { AppMessages } from '../i18n/LocaleProvider';

interface VerificationReviewQueueProps {
  locale: Locale;
  messages: AppMessages;
}

export function VerificationReviewQueue({
  locale,
  messages,
}: VerificationReviewQueueProps) {
  const [items, setItems] = useState<AdminVerificationSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await adminApi.listPendingVerifications();
      setItems(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : messages.common.required);
    } finally {
      setLoading(false);
    }
  }, [messages.common.required]);

  useEffect(() => {
    let active = true;
    adminApi
      .listPendingVerifications()
      .then((list) => {
        if (!active) return;
        setItems(Array.isArray(list) ? list : []);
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

  const openDocument = async (verificationId: string, documentId: string) => {
    setError(null);
    const popup = window.open('', '_blank');
    if (!popup) {
      setError(locale === 'bn' ? 'পপ-আপ অনুমতি দিন, তারপর আবার চেষ্টা করুন।' : 'Allow pop-ups, then try again.');
      return;
    }
    popup.opener = null;
    try {
      const url = await adminApi.documentUrl(verificationId, documentId);
      popup.location.replace(url);
    } catch (err) {
      popup.close();
      setError(err instanceof ApiError ? err.message : messages.common.required);
    }
  };

  const handleApprove = async (id: string) => {
    setError(null);
    setBusyId(id);
    try {
      await adminApi.approveVerification(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : messages.common.required);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (id: string) => {
    const reason = (reasons[id] || '').trim();
    if (!reason) {
      setError(
        locale === 'bn'
          ? 'রিজেক্ট করার কারণ লিখুন'
          : 'Please enter a rejection reason',
      );
      return;
    }
    setError(null);
    setBusyId(id);
    try {
      await adminApi.rejectVerification(id, reason);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : messages.common.required);
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return <p>{messages.common.loading}</p>;
  }

  return (
    <div className="space-y-4">
      <h2>
        {locale === 'bn'
          ? 'অপেক্ষমান সেলার ভেরিফিকেশন কিউ'
          : 'Pending Seller Verifications'}
      </h2>
      {error && <p role="alert">{error}</p>}
      {items.length === 0 ? (
        <p>
          {locale === 'bn'
            ? 'কোনো অপেক্ষমান আবেদন নেই।'
            : 'No pending verification submissions.'}
        </p>
      ) : (
        <ul className="space-y-3">
          {items.map((sub) => (
            <li key={sub.id} className="border p-3 space-y-2">
              <div>
                <strong>{sub.businessName || sub.id}</strong>
                {sub.ownerName && <span> — {sub.ownerName}</span>}
                {sub.nameFlagged && (
                  <span role="note">
                    {' '}
                    ({locale === 'bn' ? 'একই নামের আরেকটি ব্যবসা আছে' : 'Duplicate business name'})
                  </span>
                )}
              </div>
              {sub.documents && sub.documents.length > 0 && (
                <ul className="list-disc pl-5 text-sm">
                  {sub.documents.map((doc) => (
                    <li key={doc.id}>
                      {doc.type}{' '}
                      <button type="button" onClick={() => openDocument(sub.id, doc.id)}>
                        {locale === 'bn' ? 'দেখুন' : 'View'}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap gap-2 items-center">
                <button
                  type="button"
                  disabled={busyId === sub.id}
                  onClick={() => handleApprove(sub.id)}
                >
                  {locale === 'bn' ? 'অনুমোদন দিন' : 'Approve'}
                </button>
                <input
                  type="text"
                  placeholder={
                    locale === 'bn' ? 'রিজেক্ট করার কারণ' : 'Rejection reason'
                  }
                  value={reasons[sub.id] || ''}
                  onChange={(e) =>
                    setReasons((prev) => ({ ...prev, [sub.id]: e.target.value }))
                  }
                />
                <button
                  type="button"
                  disabled={busyId === sub.id}
                  onClick={() => handleReject(sub.id)}
                >
                  {locale === 'bn' ? 'বাতিল করুন' : 'Reject'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={loadQueue}>
        {locale === 'bn' ? 'রিফ্রেশ করুন' : 'Refresh'}
      </button>
    </div>
  );
}
