'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, type Locale } from '../../lib/api-client';
import { adminBrandsApi, type AdminBrand } from '../../lib/admin-catalogue';
import { Badge, Button, Card, Feedback, Field, Input, Select } from '../ui/primitives';

const t = (locale: Locale, en: string, bn: string) => (locale === 'bn' ? bn : en);

/** FR-ADM-011: brands — create, edit, deactivate and merge duplicates (all products move, none are orphaned). */
export function BrandManager({ locale }: { locale: Locale }) {
  const [brands, setBrands] = useState<AdminBrand[] | null>(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<AdminBrand | 'new' | null>(null);
  const [merging, setMerging] = useState<AdminBrand | null>(null);
  const [name, setName] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [target, setTarget] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let active = true;
    adminBrandsApi
      .list(query.trim() || undefined)
      .then((list) => { if (active) { setBrands(Array.isArray(list) ? list : []); setError(null); } })
      .catch((err: unknown) => {
        if (!active) return;
        setBrands([]);
        setError(
          err instanceof ApiError && (err.status === 401 || err.status === 403)
            ? t(locale, 'Sign in with an administrator account to manage brands.', 'ব্র্যান্ড পরিচালনা করতে অ্যাডমিন অ্যাকাউন্টে সাইন ইন করুন।')
            : err instanceof ApiError ? err.message : t(locale, 'Could not load brands.', 'ব্র্যান্ড লোড করা যায়নি।'),
        );
      });
    return () => { active = false; };
  }, [query, reloadKey, locale]);

  const mergeTargets = useMemo(
    () => (brands ?? []).filter((b) => b.isActive && b.id !== merging?.id),
    [brands, merging],
  );

  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(success);
      setEditing(null);
      setMerging(null);
      reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(locale, 'The change could not be saved.', 'পরিবর্তন সংরক্ষণ করা যায়নি।'));
      if (err instanceof ApiError && err.status === 409) reload();
    } finally {
      setBusy(false);
    }
  };

  const openForm = (brand: AdminBrand | 'new') => {
    setMerging(null);
    setEditing(brand);
    setName(brand === 'new' ? '' : brand.name);
    setNameBn(brand === 'new' ? '' : brand.nameBn ?? '');
    setError(null);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(t(locale, 'Enter the brand name.', 'ব্র্যান্ডের নাম লিখুন।'));
      return;
    }
    const body = { name: name.trim(), ...(nameBn.trim() ? { nameBn: nameBn.trim() } : {}) };
    if (editing === 'new') void run(() => adminBrandsApi.create(body), t(locale, `“${body.name}” added.`, `“${body.name}” যোগ হয়েছে।`));
    else if (editing) void run(() => adminBrandsApi.update(editing.id, body), t(locale, 'Brand saved.', 'ব্র্যান্ড সংরক্ষিত হয়েছে।'));
  };

  return (
    <section aria-labelledby="brands-title" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 id="brands-title" className="text-2xl font-extrabold tracking-tight">{t(locale, 'Brands', 'ব্র্যান্ড')}</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            {t(locale, 'Merging moves every product to the kept brand, then removes the duplicate.',
              'একীভূত করলে সব পণ্য রাখা ব্র্যান্ডে যায়, তারপর ডুপ্লিকেটটি মুছে যায়।')}
          </p>
        </div>
        <Button onClick={() => openForm('new')} disabled={busy}>{t(locale, 'Add brand', 'ব্র্যান্ড যোগ করুন')}</Button>
      </div>

      <Field label={t(locale, 'Search brands', 'ব্র্যান্ড খুঁজুন')} htmlFor="brand-search">
        <Input id="brand-search" type="search" value={query} maxLength={80} onChange={(e) => setQuery(e.target.value)} />
      </Field>

      {error && <Feedback kind="error">{error}</Feedback>}
      {notice && <Feedback kind="success">{notice}</Feedback>}

      {editing && (
        <Card className="p-4 sm:p-5">
          <form onSubmit={save} noValidate aria-label={t(locale, 'Brand form', 'ব্র্যান্ড ফর্ম')} className="space-y-4">
            <h2 className="text-lg font-bold">
              {editing === 'new' ? t(locale, 'Add brand', 'ব্র্যান্ড যোগ করুন') : t(locale, `Edit “${editing.name}”`, `“${editing.name}” সম্পাদনা`)}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t(locale, 'Name', 'নাম')} htmlFor="brand-name">
                <Input id="brand-name" value={name} maxLength={80} required onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label={t(locale, 'Name (Bangla, optional)', 'নাম (বাংলা, ঐচ্ছিক)')} htmlFor="brand-name-bn">
                <Input id="brand-name-bn" value={nameBn} maxLength={80} lang="bn" onChange={(e) => setNameBn(e.target.value)} />
              </Field>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={busy}>{t(locale, 'Save', 'সংরক্ষণ')}</Button>
              <Button variant="secondary" onClick={() => setEditing(null)}>{t(locale, 'Cancel', 'বাতিল')}</Button>
            </div>
          </form>
        </Card>
      )}

      {merging && (
        <Card className="space-y-3 p-4 sm:p-5">
          <h2 className="text-lg font-bold">{t(locale, `Merge “${merging.name}” into another brand`, `“${merging.name}” অন্য ব্র্যান্ডে একীভূত করুন`)}</h2>
          <Field label={t(locale, 'Keep this brand', 'এই ব্র্যান্ড রাখুন')} htmlFor="merge-target"
            hint={t(locale, `${merging.productCount} product(s) will move. This cannot be undone.`, `${merging.productCount}টি পণ্য সরবে। এটি ফেরানো যায় না।`)}>
            <Select id="merge-target" value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">{t(locale, 'Choose a brand', 'ব্র্যান্ড বাছুন')}</option>
              {mergeTargets.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" disabled={busy || !target}
              onClick={() => run(() => adminBrandsApi.merge(merging.id, target), t(locale, 'Brands merged.', 'ব্র্যান্ড একীভূত হয়েছে।'))}>
              {t(locale, 'Confirm merge', 'একীভূত নিশ্চিত করুন')}
            </Button>
            <Button variant="secondary" onClick={() => setMerging(null)}>{t(locale, 'Cancel', 'বাতিল')}</Button>
          </div>
        </Card>
      )}

      {brands === null && <Feedback kind="loading">{t(locale, 'Loading brands…', 'ব্র্যান্ড লোড হচ্ছে…')}</Feedback>}
      {brands?.length === 0 && !error && <Feedback kind="empty">{t(locale, 'No brands found.', 'কোনো ব্র্যান্ড পাওয়া যায়নি।')}</Feedback>}

      <ul className="space-y-2">
        {(brands ?? []).map((b) => (
          <li key={b.id} className={`rounded-2xl border border-border bg-surface p-3 sm:p-4 ${b.isActive ? '' : 'opacity-80'}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="break-words font-semibold">{b.name}</p>
                {b.nameBn && <p className="break-words text-sm text-muted" lang="bn">{b.nameBn}</p>}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {!b.isActive && <Badge tone="warning">{t(locale, 'Inactive', 'নিষ্ক্রিয়')}</Badge>}
                <Badge>{t(locale, `${b.productCount} products`, `${b.productCount}টি পণ্য`)}</Badge>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => openForm(b)}>{t(locale, 'Edit', 'সম্পাদনা')}</Button>
              <Button size="sm" variant="secondary" disabled={busy}
                onClick={() => run(() => adminBrandsApi.update(b.id, { isActive: !b.isActive }),
                  b.isActive ? t(locale, 'Brand deactivated.', 'ব্র্যান্ড নিষ্ক্রিয় হয়েছে।') : t(locale, 'Brand reactivated.', 'ব্র্যান্ড সক্রিয় হয়েছে।'))}>
                {b.isActive ? t(locale, 'Deactivate', 'নিষ্ক্রিয় করুন') : t(locale, 'Reactivate', 'সক্রিয় করুন')}
              </Button>
              <Button size="sm" variant="secondary" disabled={busy}
                onClick={() => { setEditing(null); setTarget(''); setMerging(b); }}>
                {t(locale, 'Merge into…', 'একীভূত করুন…')}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
