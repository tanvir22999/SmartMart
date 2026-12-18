'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, apiRequest } from '../../lib/api-client';
import { useLocale } from '../i18n/LocaleProvider';

type CustomerAddress = {
  id: string; label: string | null; recipient: string; phone: string; district: string;
  area: string; line: string; lat: number | null; lng: number | null; isDefault: boolean;
  createdAt: string; updatedAt: string;
};
type AddressForm = {
  label: string; recipient: string; phone: string; district: string; area: string; line: string;
  lat: string; lng: string; isDefault: boolean;
};
const emptyForm: AddressForm = {
  label: '', recipient: '', phone: '', district: '', area: '', line: '',
  lat: '', lng: '', isDefault: false,
};

export function CustomerAddresses() {
  const { locale } = useLocale();
  const bn = locale === 'bn';
  const t = (bangla: string, english: string) => bn ? bangla : english;
  const [items, setItems] = useState<CustomerAddress[]>([]);
  const [form, setForm] = useState<AddressForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAddresses = async () => {
    const result = await apiRequest<{ items: CustomerAddress[] }>('/me/addresses');
    setItems(result.items);
  };

  useEffect(() => {
    let active = true;
    apiRequest<{ items: CustomerAddress[] }>('/me/addresses')
      .then((result) => { if (active) setItems(result.items); })
      .catch((err: unknown) => {
        if (active) setError(err instanceof ApiError ? err.message : t('ঠিকানা লোড করা যায়নি।', 'Could not load your addresses.'));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
    // Locale is read from the shared application provider.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetForm = () => { setForm(emptyForm); setEditingId(null); };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (Boolean(form.lat.trim()) !== Boolean(form.lng.trim())) {
      setError(t('ম্যাপ পিন দিতে অক্ষাংশ ও দ্রাঘিমাংশ দুটিই লিখুন।', 'Enter both latitude and longitude for a map pin.'));
      return;
    }
    setSaving(true);
    try {
      const body = {
        label: form.label.trim() || null,
        recipient: form.recipient.trim(),
        phone: form.phone.trim(),
        district: form.district.trim(),
        area: form.area.trim(),
        line: form.line.trim(),
        lat: form.lat.trim() ? Number(form.lat) : null,
        lng: form.lng.trim() ? Number(form.lng) : null,
        isDefault: form.isDefault,
      };
      await apiRequest(editingId ? `/me/addresses/${editingId}` : '/me/addresses', {
        method: editingId ? 'PATCH' : 'POST', body,
      });
      await loadAddresses();
      resetForm();
      setNotice(t('ডেলিভারি ঠিকানা সংরক্ষণ হয়েছে।', 'Delivery address saved.'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('ঠিকানা সংরক্ষণ করা যায়নি।', 'Could not save the address.'));
    } finally { setSaving(false); }
  };

  const editAddress = (address: CustomerAddress) => {
    setForm({
      label: address.label ?? '', recipient: address.recipient, phone: address.phone,
      district: address.district, area: address.area, line: address.line,
      lat: address.lat === null ? '' : String(address.lat),
      lng: address.lng === null ? '' : String(address.lng), isDefault: address.isDefault,
    });
    setEditingId(address.id);
    setError(null);
    setNotice(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const setDefault = async (address: CustomerAddress) => {
    setError(null); setNotice(null);
    try {
      await apiRequest(`/me/addresses/${address.id}`, { method: 'PATCH', body: { isDefault: true } });
      await loadAddresses();
      setNotice(t('ডিফল্ট ঠিকানা পরিবর্তন হয়েছে।', 'Default address updated.'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('ডিফল্ট ঠিকানা পরিবর্তন করা যায়নি।', 'Could not update the default address.'));
    }
  };

  const removeAddress = async (address: CustomerAddress) => {
    if (!window.confirm(t('এই ঠিকানাটি মুছে ফেলতে চান?', 'Remove this delivery address?'))) return;
    setError(null); setNotice(null);
    try {
      await apiRequest(`/me/addresses/${address.id}`, { method: 'DELETE' });
      await loadAddresses();
      if (editingId === address.id) resetForm();
      setNotice(t('ঠিকানাটি সরানো হয়েছে।', 'Address removed.'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('ঠিকানা সরানো যায়নি।', 'Could not remove the address.'));
    }
  };

  const useCurrentLocation = () => {
    setError(null);
    if (!navigator.geolocation) {
      setError(t('এই ব্রাউজারে অবস্থান সেবা পাওয়া যাচ্ছে না।', 'Location is not available in this browser.'));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setForm((current) => ({ ...current, lat: coords.latitude.toFixed(6), lng: coords.longitude.toFixed(6) }));
        setLocating(false);
        setNotice(t('বর্তমান অবস্থান যোগ হয়েছে।', 'Current location added.'));
      },
      () => {
        setError(t('অবস্থান পাওয়া যায়নি। অনুমতি দিন অথবা স্থানাঙ্ক হাতে লিখুন।', 'Could not get your location. Allow access or enter coordinates manually.'));
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  return (
    <section className="mx-auto w-full max-w-4xl space-y-6">
      <header className="space-y-1 border-b pb-4">
        <h1 className="text-2xl font-semibold">{t('ডেলিভারি ঠিকানা', 'Delivery addresses')}</h1>
        <p className="text-sm text-muted">{t('সর্বোচ্চ ১০টি ঠিকানা সংরক্ষণ করুন। একটি ঠিকানা ডিফল্ট থাকবে।', 'Save up to 10 addresses. One address stays selected as your default.')}</p>
      </header>

      {error && <p role="alert" className="rounded-xl border border-red-300 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-green-300 p-3 text-sm text-green-800">{notice}</p>}

      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{editingId ? t('ঠিকানা সম্পাদনা', 'Edit address') : t('নতুন ঠিকানা যোগ করুন', 'Add a new address')}</h2>
          {editingId && <button type="button" onClick={resetForm} className="min-h-11 rounded-lg border px-3 text-sm">{t('বাতিল', 'Cancel')}</button>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span>{t('ঠিকানার নাম (ঐচ্ছিক)', 'Address label (optional)')}</span>
            <input value={form.label} maxLength={30} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder={t('বাসা, অফিস', 'Home, Office')} className="min-h-11 w-full rounded-lg border border-border bg-background px-3" />
          </label>
          <label className="space-y-1 text-sm">
            <span>{t('প্রাপকের নাম', 'Recipient name')}</span>
            <input value={form.recipient} required maxLength={120} onChange={(e) => setForm({ ...form, recipient: e.target.value })} className="min-h-11 w-full rounded-lg border border-border bg-background px-3" />
          </label>
          <label className="space-y-1 text-sm">
            <span>{t('বাংলাদেশি মোবাইল নম্বর', 'Bangladesh mobile number')}</span>
            <input type="tel" value={form.phone} required pattern="(?:\+8801[3-9][0-9]{8}|01[3-9][0-9]{8})" placeholder="01XXXXXXXXX" onChange={(e) => setForm({ ...form, phone: e.target.value })} className="min-h-11 w-full rounded-lg border border-border bg-background px-3" />
          </label>
          <label className="space-y-1 text-sm">
            <span>{t('জেলা', 'District')}</span>
            <input value={form.district} required maxLength={60} onChange={(e) => setForm({ ...form, district: e.target.value })} className="min-h-11 w-full rounded-lg border border-border bg-background px-3" />
          </label>
          <label className="space-y-1 text-sm">
            <span>{t('এলাকা', 'Area')}</span>
            <input value={form.area} required maxLength={80} onChange={(e) => setForm({ ...form, area: e.target.value })} className="min-h-11 w-full rounded-lg border border-border bg-background px-3" />
          </label>
          <label className="space-y-1 text-sm sm:col-span-2">
            <span>{t('বাড়ি, সড়ক ও বিস্তারিত ঠিকানা', 'House, road and street details')}</span>
            <textarea value={form.line} required maxLength={250} rows={3} onChange={(e) => setForm({ ...form, line: e.target.value })} className="w-full rounded-lg border border-border bg-background px-3 py-2" />
          </label>
        </div>

        <div className="space-y-3 rounded-xl bg-background p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-medium">{t('ম্যাপ পিন (ঐচ্ছিক)', 'Map pin (optional)')}</h3>
              <p className="text-xs text-muted">{t('GPS ব্যবহার করুন অথবা স্থানাঙ্ক হাতে লিখুন।', 'Use GPS or enter coordinates manually.')}</p>
            </div>
            <button type="button" disabled={locating} onClick={useCurrentLocation} className="min-h-11 rounded-lg border border-border px-3 text-sm font-medium disabled:opacity-50">
              {locating ? t('অবস্থান খোঁজা হচ্ছে…', 'Locating…') : t('বর্তমান অবস্থান নিন', 'Use current location')}
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span>{t('অক্ষাংশ (Latitude)', 'Latitude')}</span>
              <input type="number" step="0.000001" min="-90" max="90" value={form.lat} onChange={(e) => setForm({ ...form, lat: e.target.value })} className="min-h-11 w-full rounded-lg border border-border bg-surface px-3" />
            </label>
            <label className="space-y-1 text-sm">
              <span>{t('দ্রাঘিমাংশ (Longitude)', 'Longitude')}</span>
              <input type="number" step="0.000001" min="-180" max="180" value={form.lng} onChange={(e) => setForm({ ...form, lng: e.target.value })} className="min-h-11 w-full rounded-lg border border-border bg-surface px-3" />
            </label>
          </div>
        </div>
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
          <input type="checkbox" checked={form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })} className="h-4 w-4" />
          {t('ডিফল্ট ডেলিভারি ঠিকানা হিসেবে রাখুন', 'Set as the default delivery address')}
        </label>
        <button type="submit" disabled={saving} className="min-h-11 rounded-xl bg-brand-action px-5 font-semibold text-white hover:bg-brand-action-hover disabled:opacity-50">
          {saving ? t('সংরক্ষণ হচ্ছে…', 'Saving…') : editingId ? t('পরিবর্তন সংরক্ষণ', 'Save changes') : t('ঠিকানা সংরক্ষণ', 'Save address')}
        </button>
      </form>

      <section className="space-y-3" aria-labelledby="saved-addresses-heading">
        <div className="flex items-center justify-between">
          <h2 id="saved-addresses-heading" className="text-lg font-semibold">{t('সংরক্ষিত ঠিকানা', 'Saved addresses')}</h2>
          <span className="text-sm text-muted">{items.length}/10</span>
        </div>
        {loading ? (
          <div aria-busy="true" className="rounded-xl border p-5 text-sm text-muted">{t('ঠিকানা লোড হচ্ছে…', 'Loading addresses…')}</div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-dashed p-6 text-center">
            <p className="font-medium">{t('এখনো কোনো ঠিকানা যোগ করা হয়নি', 'No delivery addresses saved yet')}</p>
            <p className="mt-1 text-sm text-muted">{t('চেকআউটে দ্রুত ঠিকানা বেছে নিতে প্রথম ঠিকানাটি যোগ করুন।', 'Add your first address to select it quickly at checkout.')}</p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {items.map((address) => (
              <article key={address.id} className="space-y-3 rounded-xl border border-border bg-surface p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{address.label || t('ডেলিভারি ঠিকানা', 'Delivery address')}</h3>
                  {address.isDefault && <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-900">{t('ডিফল্ট', 'Default')}</span>}
                </div>
                <div className="space-y-1 text-sm">
                  <p className="font-medium">{address.recipient} · {address.phone}</p>
                  <p>{address.line}</p>
                  <p>{address.area}, {address.district}</p>
                  {address.lat !== null && address.lng !== null && <p className="text-xs text-muted">{address.lat.toFixed(6)}, {address.lng.toFixed(6)}</p>}
                </div>
                <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                  <button type="button" onClick={() => editAddress(address)} className="min-h-11 rounded-lg border px-3 text-sm">{t('সম্পাদনা', 'Edit')}</button>
                  {!address.isDefault && <button type="button" onClick={() => setDefault(address)} className="min-h-11 rounded-lg border px-3 text-sm">{t('ডিফল্ট করুন', 'Make default')}</button>}
                  <button type="button" onClick={() => removeAddress(address)} className="min-h-11 rounded-lg px-3 text-sm text-red-700 hover:bg-red-50">{t('সরান', 'Remove')}</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}
