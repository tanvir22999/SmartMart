'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ApiError, apiRequest } from '../../lib/api-client';
import { useLocale } from '../i18n/LocaleProvider';
import { SiteHeader } from '../common/SiteHeader';

type CustomerDetail = {
  id: string; name: string; email: string | null; phone: string | null;
  status: string; language: string;
  verification: { emailVerified: boolean; phoneVerified: boolean; emailVerifiedAt: string | null; phoneVerifiedAt: string | null };
  createdAt: string; updatedAt: string; profileCreatedAt: string | null; profileUpdatedAt: string | null;
  sessionActivity: { total: number; active: number; lastSeenAt: string | null };
  orderHistoryAvailable: boolean;
};
type ActivityItem = {
  id: string; actorId: string | null; action: string;
  before: Record<string, string> | null; after: Record<string, string> | null;
  ipAddress: string | null; createdAt: string;
};
type ActivityResult = { items: ActivityItem[]; total: number; page: number; pageSize: number; pageCount: number };

export function AdminCustomerDetailPage() {
  const params = useParams<{ userId: string }>();
  const customerId = params.userId;
  const { locale } = useLocale();
  const bn = locale === 'bn';
  const t = useCallback((en: string, bnText: string) => bn ? bnText : en, [bn]);
  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [activity, setActivity] = useState<ActivityResult | null>(null);
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState<'profile' | 'activity'>('profile');
  const [loading, setLoading] = useState(true);
  const [activityLoading, setActivityLoading] = useState(false);
  const [error, setError] = useState('');
  const [forbidden, setForbidden] = useState(false);
  const [targetStatus, setTargetStatus] = useState<'ACTIVE' | 'SUSPENDED' | null>(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  const fetchCustomer = useCallback(
    () => apiRequest<CustomerDetail>('/admin/customers/' + customerId),
    [customerId],
  );
  const fetchActivity = useCallback(
    () => apiRequest<ActivityResult>('/admin/customers/' + customerId + '/activity?page=' + page + '&pageSize=20'),
    [customerId, page],
  );

  useEffect(() => {
    let active = true;
    void fetchCustomer().then((result) => {
      if (active) setCustomer(result);
    }).catch((e: unknown) => {
      if (!active) return;
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) setForbidden(true);
      setError(e instanceof Error ? e.message : t('Could not load customer.','গ্রাহকের তথ্য লোড করা যায়নি।'));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [fetchCustomer, t]);

  useEffect(() => {
    if (tab !== 'activity') return;
    let active = true;
    void fetchActivity().then((result) => {
      if (active) setActivity(result);
    }).catch((e: unknown) => {
      if (active) setError(e instanceof Error ? e.message : t('Could not load activity.','কার্যক্রম লোড করা যায়নি।'));
    }).finally(() => {
      if (active) setActivityLoading(false);
    });
    return () => { active = false; };
  }, [tab, fetchActivity, t]);

  const changeStatus = async () => {
    if (!targetStatus || reason.trim().length < 5) return;
    setSaving(true); setError(''); setNotice('');
    try {
      const result = await apiRequest<{ notification: 'SENT' | 'NOT_SENT' | 'NOT_REQUIRED' }>(
        '/admin/users/' + customerId + '/status',
        { method: 'PATCH', body: { status: targetStatus, reason: reason.trim() } },
      );
      setTargetStatus(null); setReason('');
      setNotice(result.notification === 'SENT'
        ? t('Account updated and customer email notification sent.','অ্যাকাউন্ট আপডেট হয়েছে এবং গ্রাহককে ইমেইল পাঠানো হয়েছে।')
        : t('Account updated, but customer notification could not be confirmed.','অ্যাকাউন্ট আপডেট হয়েছে, তবে গ্রাহকের নোটিফিকেশন নিশ্চিত করা যায়নি।'));
      const refreshedCustomer = await fetchCustomer();
      setCustomer(refreshedCustomer);
      if (tab === 'activity') {
        const refreshedActivity = await fetchActivity();
        setActivity(refreshedActivity);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : t('Account update failed.','অ্যাকাউন্ট আপডেট করা যায়নি।'));
    } finally { setSaving(false); }
  };

  const date = (value: string | null) => value
    ? new Intl.DateTimeFormat(bn ? 'bn-BD' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' }).format(new Date(value))
    : '—';

  return <div className="min-h-screen bg-canvas">
    <SiteHeader variant="admin" />
    <main id="page-content" className="mx-auto max-w-5xl px-4 py-7 sm:px-6 lg:px-8">
      <Link href="/admin/users" className="text-sm font-semibold text-brand-700 underline-offset-2 hover:underline">← {t('Back to customer search','গ্রাহক অনুসন্ধানে ফিরুন')}</Link>
      <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-brand-700">{t('Customer investigation','গ্রাহক অনুসন্ধান')}</p>
      {loading ? <p role="status" className="mt-6 rounded-xl border border-border bg-surface p-6">{t('Loading customer…','গ্রাহকের তথ্য লোড হচ্ছে…')}</p>
      : forbidden ? <section role="alert" className="mt-5 rounded-xl border border-red-300 bg-red-50 p-6 text-red-900">{t('You do not have permission to view this customer.','এই গ্রাহকের তথ্য দেখার অনুমতি আপনার নেই।')}</section>
      : error && !customer ? <section role="alert" className="mt-5 rounded-xl border border-red-300 bg-red-50 p-6 text-red-900">{error}</section>
      : !customer ? <p className="mt-6 rounded-xl border border-border bg-surface p-6">{t('Customer not found.','গ্রাহক পাওয়া যায়নি।')}</p>
      : <>
        <section className="mt-4 rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div><h1 className="text-2xl font-bold">{customer.name}</h1><p className="mt-1 break-all text-xs text-muted-foreground">{customer.id}</p><span className="mt-3 inline-flex rounded-full border border-border px-3 py-1 text-sm font-semibold">{customer.status}</span></div>
            <div className="flex flex-wrap gap-2">
              {customer.status === 'ACTIVE' && <button onClick={() => { setTargetStatus('SUSPENDED'); setReason(''); }} className="min-h-10 rounded-lg border border-red-300 px-4 text-red-700">{t('Suspend customer','গ্রাহক স্থগিত')}</button>}
              {customer.status === 'SUSPENDED' && <button onClick={() => { setTargetStatus('ACTIVE'); setReason(''); }} className="min-h-10 rounded-lg border border-border px-4">{t('Reactivate customer','গ্রাহক সক্রিয় করুন')}</button>}
            </div>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div><p className="text-xs text-muted-foreground">{t('Email (masked)','ইমেইল (আংশিক গোপন)')}</p><p className="mt-1 font-medium break-all">{customer.email ?? '—'}</p><p className="mt-1 text-xs">{customer.verification.emailVerified ? t('Verified','যাচাইকৃত') : t('Not verified','যাচাই হয়নি')}</p></div>
            <div><p className="text-xs text-muted-foreground">{t('Phone (masked)','ফোন (আংশিক গোপন)')}</p><p className="mt-1 font-medium">{customer.phone ?? '—'}</p><p className="mt-1 text-xs">{customer.verification.phoneVerified ? t('Verified','যাচাইকৃত') : t('Not verified','যাচাই হয়নি')}</p></div>
            <div><p className="text-xs text-muted-foreground">{t('Registered','নিবন্ধনের সময়')}</p><p className="mt-1">{date(customer.createdAt)}</p></div>
            <div><p className="text-xs text-muted-foreground">{t('Last account update','সর্বশেষ অ্যাকাউন্ট আপডেট')}</p><p className="mt-1">{date(customer.updatedAt)}</p></div>
            <div><p className="text-xs text-muted-foreground">{t('Email verified at','ইমেইল যাচাইয়ের সময়')}</p><p className="mt-1">{date(customer.verification.emailVerifiedAt)}</p></div>
            <div><p className="text-xs text-muted-foreground">{t('Phone verified at','ফোন যাচাইয়ের সময়')}</p><p className="mt-1">{date(customer.verification.phoneVerifiedAt)}</p></div>
          </div>
          <div className="mt-5 rounded-xl bg-canvas p-4">
            <h2 className="font-semibold">{t('Session activity','সেশন কার্যক্রম')}</h2>
            <div className="mt-2 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              <p>{t('Total sessions','মোট সেশন')}: <b>{customer.sessionActivity.total}</b></p>
              <p>{t('Active sessions','সক্রিয় সেশন')}: <b>{customer.sessionActivity.active}</b></p>
              <p className="col-span-2 sm:col-span-1">{t('Last seen','সর্বশেষ দেখা')}: <b>{date(customer.sessionActivity.lastSeenAt)}</b></p>
            </div>
          </div>
          {!customer.orderHistoryAvailable && <p className="mt-4 text-sm text-muted-foreground">{t('Order history is not available: no approved order API/model is present in this branch.','অর্ডার ইতিহাস পাওয়া যাচ্ছে না: এই branch-এ অনুমোদিত order API/model নেই।')}</p>}
        </section>
        {error && <p role="alert" className="mt-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
        {notice && <p role="status" className="mt-4 rounded-lg border border-border bg-surface p-3 text-sm">{notice}</p>}
        <div className="mt-5 flex gap-2 border-b border-border">
          <button onClick={() => setTab('profile')} aria-pressed={tab === 'profile'} className={'min-h-11 border-b-2 px-4 text-sm font-semibold ' + (tab === 'profile' ? 'border-brand-700 text-brand-700' : 'border-transparent')}>{t('Profile','প্রোফাইল')}</button>
          <button onClick={() => { setActivityLoading(true); setTab('activity'); }} aria-pressed={tab === 'activity'} className={'min-h-11 border-b-2 px-4 text-sm font-semibold ' + (tab === 'activity' ? 'border-brand-700 text-brand-700' : 'border-transparent')}>{t('Activity & audit','কার্যক্রম ও অডিট')}</button>
        </div>
        {tab === 'activity' && <section className="mt-4 overflow-hidden rounded-2xl border border-border bg-surface">
          {activityLoading ? <p role="status" className="p-6">{t('Loading activity…','কার্যক্রম লোড হচ্ছে…')}</p>
          : !activity?.items.length ? <p className="p-6 text-center text-sm text-muted-foreground">{t('No recorded activity yet.','এখনও কোনো কার্যক্রম রেকর্ড হয়নি।')}</p>
          : <ul className="divide-y divide-border">{activity.items.map(item => <li key={item.id} className="p-4">
            <div className="flex flex-col justify-between gap-1 sm:flex-row"><b className="text-sm">{item.action}</b><time className="text-xs text-muted-foreground">{date(item.createdAt)}</time></div>
            <p className="mt-1 text-xs text-muted-foreground">{t('Actor','কার্যসম্পাদক')}: {item.actorId ?? '—'} · IP: {item.ipAddress ?? '—'}</p>
            {(item.before || item.after) && <p className="mt-2 text-sm">{item.before?.status ?? '—'} → {item.after?.status ?? '—'}{item.after?.reason ? ' · ' + item.after.reason : ''}</p>}
          </li>)}</ul>}
          {activity && <div className="flex items-center justify-between border-t border-border p-4 text-sm"><span>{t('Page','পৃষ্ঠা')} {activity.page}/{Math.max(1, activity.pageCount)} · {t('Total','মোট')} {activity.total}</span><div className="flex gap-2"><button disabled={page <= 1 || activityLoading} onClick={() => { setActivityLoading(true); setPage(p => p - 1); }} className="min-h-10 rounded-lg border border-border px-3 disabled:opacity-40">{t('Previous','আগের')}</button><button disabled={page >= activity.pageCount || activityLoading} onClick={() => { setActivityLoading(true); setPage(p => p + 1); }} className="min-h-10 rounded-lg border border-border px-3 disabled:opacity-40">{t('Next','পরের')}</button></div></div>}
        </section>}
      </>}
      {targetStatus && <div role="dialog" aria-modal="true" aria-labelledby="customer-status-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
        <div className="w-full max-w-lg rounded-2xl bg-surface p-6 shadow-xl">
          <h2 id="customer-status-title" className="text-xl font-bold">{targetStatus === 'SUSPENDED' ? t('Suspend customer','গ্রাহক স্থগিত') : t('Reactivate customer','গ্রাহক সক্রিয় করুন')}</h2>
          <p className="mt-2 text-sm">{customer?.name}</p>
          <label className="mt-4 block text-sm">{t('Reason (required)','কারণ (আবশ্যক)')}<textarea value={reason} onChange={e => setReason(e.target.value)} minLength={5} maxLength={500} rows={4} className="mt-1 w-full rounded-lg border border-border bg-surface p-3" /></label>
          <div className="mt-5 flex justify-end gap-2"><button onClick={() => setTargetStatus(null)} className="min-h-10 rounded-lg border border-border px-4">{t('Cancel','বাতিল')}</button><button disabled={saving || reason.trim().length < 5} onClick={() => void changeStatus()} className="min-h-10 rounded-lg bg-brand-action px-4 font-semibold text-white disabled:opacity-50">{saving ? t('Saving…','সংরক্ষণ হচ্ছে…') : t('Confirm','নিশ্চিত করুন')}</button></div>
        </div>
      </div>}
    </main>
  </div>;
}
