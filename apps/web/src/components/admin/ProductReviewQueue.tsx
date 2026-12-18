'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ApiError, Locale } from '../../lib/api-client';
import { adminCatalogueApi, ProductReviewStatus, ReviewProduct } from '../../lib/admin-catalogue';
import { Badge, Button, Card, Feedback } from '../ui/primitives';

const t = (locale: Locale, en: string, bn: string) => (locale === 'bn' ? bn : en);
const STATUSES: ProductReviewStatus[] = ['PENDING', 'ACTIVE', 'REJECTED'];

const statusLabel = (locale: Locale, s: ProductReviewStatus) =>
  ({
    PENDING: t(locale, 'Pending', 'অপেক্ষমাণ'),
    ACTIVE: t(locale, 'Approved', 'অনুমোদিত'),
    REJECTED: t(locale, 'Rejected', 'প্রত্যাখ্যাত'),
  })[s];

const fmtAttrs = (attrs: Record<string, unknown> | null | undefined) =>
  Object.entries(attrs ?? {}).map(([k, v]) => `${k}: ${String(v)}`);

/** Admin review of seller-proposed products. Only approved products become public. */
export function ProductReviewQueue({ locale }: { locale: Locale }) {
  const [status, setStatus] = useState<ProductReviewStatus>('PENDING');
  const [items, setItems] = useState<ReviewProduct[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let active = true;
    adminCatalogueApi
      .listProducts(status)
      .then((list) => {
        if (!active) return;
        setItems(Array.isArray(list) ? list : []);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setItems([]);
        setError(
          err instanceof ApiError && (err.status === 401 || err.status === 403)
            ? t(locale, 'Sign in with an administrator account to review products.', 'পণ্য পর্যালোচনা করতে অ্যাডমিন অ্যাকাউন্টে সাইন ইন করুন।')
            : err instanceof ApiError
              ? err.message
              : t(locale, 'Could not load products.', 'পণ্য লোড করা যায়নি।'),
        );
      });
    return () => {
      active = false;
    };
  }, [status, reloadKey, locale]);

  const switchStatus = (next: ProductReviewStatus) => {
    if (next === status) return;
    setItems(null);
    setError(null);
    setNotice(null);
    setRejecting(null);
    setStatus(next);
  };

  const decide = async (product: ReviewProduct, decision: 'APPROVE' | 'REJECT') => {
    setError(null);
    setNotice(null);
    const reason = (reasons[product.id] ?? '').trim();
    if (decision === 'REJECT' && !reason) {
      setError(t(locale, 'Enter a reason before rejecting.', 'প্রত্যাখ্যানের আগে কারণ লিখুন।'));
      return;
    }
    setBusyId(product.id);
    try {
      if (decision === 'APPROVE') await adminCatalogueApi.approveProduct(product.id);
      else await adminCatalogueApi.rejectProduct(product.id, reason);
      setItems((prev) => (prev ?? []).filter((p) => p.id !== product.id));
      setRejecting(null);
      setNotice(
        decision === 'APPROVE'
          ? t(locale, `“${product.nameEn}” approved. It can now appear in customer search.`, `“${product.nameBn ?? product.nameEn}” অনুমোদিত হয়েছে। এটি এখন গ্রাহকের সার্চে দেখা যাবে।`)
          : t(locale, `“${product.nameEn}” rejected.`, `“${product.nameBn ?? product.nameEn}” প্রত্যাখ্যাত হয়েছে।`),
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError(t(locale, 'Another admin already reviewed this product. The list was refreshed.', 'আরেকজন অ্যাডমিন পণ্যটি ইতোমধ্যে পর্যালোচনা করেছেন। তালিকা হালনাগাদ হয়েছে।'));
        reload();
      } else {
        setError(err instanceof ApiError ? err.message : t(locale, 'The decision could not be saved.', 'সিদ্ধান্ত সংরক্ষণ করা যায়নি।'));
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section aria-labelledby="product-review-title" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 id="product-review-title" className="text-2xl font-extrabold tracking-tight">
            {t(locale, 'Product review', 'পণ্য পর্যালোচনা')}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            {t(locale, 'Products proposed by sellers stay hidden from customers until an administrator approves them.',
              'বিক্রেতাদের প্রস্তাবিত পণ্য অ্যাডমিন অনুমোদন না করা পর্যন্ত গ্রাহকদের কাছে দেখা যায় না।')}
          </p>
        </div>
        <div role="group" aria-label={t(locale, 'Filter by status', 'অবস্থা অনুযায়ী ফিল্টার')} className="flex gap-1 rounded-xl border border-border bg-surface p-1">
          {STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={s === status}
              onClick={() => switchStatus(s)}
              className={`min-h-11 rounded-lg px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 ${
                s === status ? 'bg-brand-action text-white' : 'text-foreground hover:bg-background'
              }`}
            >
              {statusLabel(locale, s)}
            </button>
          ))}
        </div>
      </div>

      {error && <Feedback kind="error">{error}</Feedback>}
      {notice && <Feedback kind="success">{notice}</Feedback>}
      {items === null && <Feedback kind="loading">{t(locale, 'Loading products…', 'পণ্য লোড হচ্ছে…')}</Feedback>}
      {items?.length === 0 && !error && (
        <Feedback kind="empty">
          {status === 'PENDING'
            ? t(locale, 'No products are waiting for review.', 'পর্যালোচনার জন্য কোনো পণ্য অপেক্ষমাণ নেই।')
            : t(locale, 'No products with this status.', 'এই অবস্থায় কোনো পণ্য নেই।')}
        </Feedback>
      )}

      <ul className="grid gap-4 lg:grid-cols-2">
        {items?.map((p) => {
          const attrs = fmtAttrs(p.attributes);
          const name = locale === 'bn' ? p.nameBn ?? p.nameEn : p.nameEn;
          return (
            <li key={p.id} className="motion-safe:animate-[fadeIn_.2s_ease-out]">
              <Card className="h-full space-y-3 p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="text-lg font-bold leading-snug">{name}</h2>
                  <Badge>{statusLabel(locale, p.status)}</Badge>
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                  <dt className="text-muted">{t(locale, 'Category', 'ক্যাটাগরি')}</dt>
                  <dd>{p.category?.nameEn ?? '—'}</dd>
                  <dt className="text-muted">{t(locale, 'Brand', 'ব্র্যান্ড')}</dt>
                  <dd>{p.brand?.name ?? '—'}</dd>
                  <dt className="text-muted">{t(locale, 'Model', 'মডেল')}</dt>
                  <dd>{p.model ?? '—'}</dd>
                  <dt className="text-muted">{t(locale, 'Proposed', 'প্রস্তাবিত')}</dt>
                  <dd>{new Date(p.createdAt).toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-GB')}</dd>
                </dl>
                {attrs.length > 0 && (
                  <p className="text-sm">
                    <span className="text-muted">{t(locale, 'Specifications', 'বৈশিষ্ট্য')}: </span>
                    {attrs.join(' · ')}
                  </p>
                )}
                {p.variants.length > 0 && (
                  <ul className="space-y-1 text-sm">
                    {p.variants.map((v) => (
                      <li key={v.id}>
                        <span className="text-muted">{t(locale, 'Variant', 'ভ্যারিয়েন্ট')}: </span>
                        {v.variantKey}
                        {v.gtin ? ` · GTIN ${v.gtin}` : ''}
                        {fmtAttrs(v.attributes).length > 0 ? ` · ${fmtAttrs(v.attributes).join(', ')}` : ''}
                      </li>
                    ))}
                  </ul>
                )}

                {p.status === 'PENDING' && (
                  <div className="space-y-2 border-t border-border pt-3">
                    {rejecting === p.id && (
                      <label className="block text-sm">
                        <span className="font-medium">{t(locale, 'Reason for rejection', 'প্রত্যাখ্যানের কারণ')}</span>
                        <textarea
                          className="mt-1 min-h-20 w-full rounded-xl border border-border bg-surface p-3 text-base focus-visible:border-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700/20 sm:text-sm"
                          maxLength={500}
                          value={reasons[p.id] ?? ''}
                          onChange={(e) => setReasons((r) => ({ ...r, [p.id]: e.target.value }))}
                        />
                      </label>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Button disabled={busyId === p.id} onClick={() => decide(p, 'APPROVE')}>
                        {busyId === p.id ? t(locale, 'Saving…', 'সংরক্ষণ হচ্ছে…') : t(locale, 'Approve', 'অনুমোদন')}
                      </Button>
                      {rejecting === p.id ? (
                        <>
                          <Button variant="danger" disabled={busyId === p.id} onClick={() => decide(p, 'REJECT')}>
                            {t(locale, 'Confirm rejection', 'প্রত্যাখ্যান নিশ্চিত করুন')}
                          </Button>
                          <Button variant="secondary" onClick={() => setRejecting(null)}>
                            {t(locale, 'Cancel', 'বাতিল')}
                          </Button>
                        </>
                      ) : (
                        <Button variant="secondary" disabled={busyId === p.id} onClick={() => setRejecting(p.id)}>
                          {t(locale, 'Reject…', 'প্রত্যাখ্যান…')}
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </Card>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
