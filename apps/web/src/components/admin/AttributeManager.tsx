'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ApiError, type Locale } from '../../lib/api-client';
import {
  adminAttributesApi, adminCategoriesApi, type AdminAttribute, type AdminCategory, type AttributeDataType,
} from '../../lib/admin-catalogue';
import { buildCategoryTree, flattenTree } from '../../lib/category-tree';
import { Badge, Button, Card, CheckboxField, Feedback, Field, Input, Select } from '../ui/primitives';

const t = (locale: Locale, en: string, bn: string) => (locale === 'bn' ? bn : en);
const KEY = /^[a-z][a-z0-9_]{0,39}$/;
const TYPES: AttributeDataType[] = ['TEXT', 'NUMBER', 'BOOLEAN'];

const typeLabel = (locale: Locale, d: AttributeDataType) =>
  ({ TEXT: t(locale, 'Text', 'লেখা'), NUMBER: t(locale, 'Number', 'সংখ্যা'), BOOLEAN: t(locale, 'Yes/No', 'হ্যাঁ/না') })[d];

interface Draft { key: string; labelEn: string; labelBn: string; dataType: AttributeDataType; unit: string; isRequired: boolean; isVariant: boolean }
const emptyDraft: Draft = { key: '', labelEn: '', labelBn: '', dataType: 'TEXT', unit: '', isRequired: false, isVariant: false };

/** FR-ADM-011: attributes per category — type, unit, required and variant flags. */
export function AttributeManager({ locale }: { locale: Locale }) {
  const params = useSearchParams();
  const [categories, setCategories] = useState<AdminCategory[] | null>(null);
  const [categoryId, setCategoryId] = useState(params.get('category') ?? '');
  const [attributes, setAttributes] = useState<AdminAttribute[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<AdminAttribute | 'new' | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  const fail = useCallback((err: unknown, fallback: string) => {
    setError(
      err instanceof ApiError && (err.status === 401 || err.status === 403)
        ? t(locale, 'Sign in with an administrator account to manage attributes.', 'অ্যাট্রিবিউট পরিচালনা করতে অ্যাডমিন অ্যাকাউন্টে সাইন ইন করুন।')
        : err instanceof ApiError ? err.message : fallback,
    );
  }, [locale]);

  useEffect(() => {
    let active = true;
    adminCategoriesApi.list()
      .then((list) => { if (active) setCategories(Array.isArray(list) ? list : []); })
      .catch((err: unknown) => { if (active) { setCategories([]); fail(err, t(locale, 'Could not load categories.', 'ক্যাটাগরি লোড করা যায়নি।')); } });
    return () => { active = false; };
  }, [fail, locale]);

  useEffect(() => {
    if (!categoryId) return;
    let active = true;
    adminAttributesApi.list(categoryId)
      .then((list) => { if (active) { setAttributes(Array.isArray(list) ? list : []); setError(null); } })
      .catch((err: unknown) => { if (active) { setAttributes([]); fail(err, t(locale, 'Could not load attributes.', 'অ্যাট্রিবিউট লোড করা যায়নি।')); } });
    return () => { active = false; };
  }, [categoryId, reloadKey, fail, locale]);

  const options = useMemo(() => flattenTree(buildCategoryTree(categories ?? [])), [categories]);

  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(success);
      setEditing(null);
      setConfirmDeleteId(null);
      reload();
    } catch (err) {
      fail(err, t(locale, 'The change could not be saved.', 'পরিবর্তন সংরক্ষণ করা যায়নি।'));
      if (err instanceof ApiError && err.status === 409) reload();
    } finally {
      setBusy(false);
    }
  };

  const openForm = (attr: AdminAttribute | 'new') => {
    setEditing(attr);
    setError(null);
    setDraft(attr === 'new' ? emptyDraft : {
      key: attr.key, labelEn: attr.labelEn, labelBn: attr.labelBn, dataType: attr.dataType,
      unit: attr.unit ?? '', isRequired: attr.isRequired, isVariant: attr.isVariant,
    });
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.labelEn.trim() || !draft.labelBn.trim()) {
      setError(t(locale, 'Enter the label in English and Bangla.', 'ইংরেজি ও বাংলা উভয় লেবেল লিখুন।'));
      return;
    }
    const body = {
      labelEn: draft.labelEn.trim(), labelBn: draft.labelBn.trim(), dataType: draft.dataType,
      unit: draft.unit.trim(), isRequired: draft.isRequired, isVariant: draft.isVariant,
    };
    if (editing === 'new') {
      if (!KEY.test(draft.key)) {
        setError(t(locale, 'The key must start with a lowercase letter and use only lowercase letters, digits and underscores.',
          'কী ছোট হাতের অক্ষর দিয়ে শুরু হবে এবং শুধু ছোট হাতের অক্ষর, সংখ্যা ও আন্ডারস্কোর থাকবে।'));
        return;
      }
      void run(() => adminAttributesApi.create(categoryId, { key: draft.key, ...body }), t(locale, 'Attribute added.', 'অ্যাট্রিবিউট যোগ হয়েছে।'));
    } else if (editing) {
      void run(() => adminAttributesApi.update(editing.id, body), t(locale, 'Attribute saved.', 'অ্যাট্রিবিউট সংরক্ষিত হয়েছে।'));
    }
  };

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  return (
    <section aria-labelledby="attributes-title" className="space-y-5">
      <div>
        <h1 id="attributes-title" className="text-2xl font-extrabold tracking-tight">{t(locale, 'Attributes', 'অ্যাট্রিবিউট')}</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          {t(locale, 'Every attribute has a type and an optional unit. An attribute that products already use cannot be deleted or retyped.',
            'প্রতিটি অ্যাট্রিবিউটের ধরন ও ঐচ্ছিক একক আছে। পণ্যে ব্যবহৃত অ্যাট্রিবিউট মোছা বা ধরন বদলানো যায় না।')}
        </p>
      </div>

      <Field label={t(locale, 'Category', 'ক্যাটাগরি')} htmlFor="attr-category">
        <Select id="attr-category" value={categoryId}
          onChange={(e) => { setCategoryId(e.target.value); setEditing(null); setNotice(null); }}>
          <option value="">{t(locale, 'Choose a category', 'ক্যাটাগরি বাছুন')}</option>
          {options.map((c) => (
            <option key={c.id} value={c.id}>{`${'— '.repeat(c.depth - 1)}${locale === 'bn' ? c.nameBn : c.nameEn}`}</option>
          ))}
        </Select>
      </Field>

      {error && <Feedback kind="error">{error}</Feedback>}
      {notice && <Feedback kind="success">{notice}</Feedback>}
      {categories === null && <Feedback kind="loading">{t(locale, 'Loading categories…', 'ক্যাটাগরি লোড হচ্ছে…')}</Feedback>}
      {!categoryId && categories !== null && (
        <Feedback kind="empty">{t(locale, 'Choose a category to manage its attributes.', 'অ্যাট্রিবিউট দেখতে একটি ক্যাটাগরি বাছুন।')}</Feedback>
      )}

      {categoryId && (
        <>
          <div>
            <Button onClick={() => openForm('new')} disabled={busy}>{t(locale, 'Add attribute', 'অ্যাট্রিবিউট যোগ করুন')}</Button>
          </div>

          {editing && (
            <Card className="p-4 sm:p-5">
              <form onSubmit={save} noValidate aria-label={t(locale, 'Attribute form', 'অ্যাট্রিবিউট ফর্ম')} className="space-y-4">
                <h2 className="text-lg font-bold">
                  {editing === 'new' ? t(locale, 'Add attribute', 'অ্যাট্রিবিউট যোগ করুন') : t(locale, `Edit “${editing.key}”`, `“${editing.key}” সম্পাদনা`)}
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  {editing === 'new' && (
                    <Field label={t(locale, 'Key', 'কী')} htmlFor="attr-key"
                      hint={t(locale, 'Lowercase letters, digits, underscores. Cannot be changed later.', 'ছোট হাতের অক্ষর, সংখ্যা, আন্ডারস্কোর। পরে বদলানো যায় না।')}>
                      <Input id="attr-key" value={draft.key} maxLength={40} required autoCapitalize="none" spellCheck={false}
                        onChange={(e) => set('key', e.target.value)} />
                    </Field>
                  )}
                  <Field label={t(locale, 'Label (English)', 'লেবেল (ইংরেজি)')} htmlFor="attr-en">
                    <Input id="attr-en" value={draft.labelEn} maxLength={80} required onChange={(e) => set('labelEn', e.target.value)} />
                  </Field>
                  <Field label={t(locale, 'Label (Bangla)', 'লেবেল (বাংলা)')} htmlFor="attr-bn">
                    <Input id="attr-bn" value={draft.labelBn} maxLength={80} required lang="bn" onChange={(e) => set('labelBn', e.target.value)} />
                  </Field>
                  <Field label={t(locale, 'Type', 'ধরন')} htmlFor="attr-type">
                    <Select id="attr-type" value={draft.dataType} onChange={(e) => set('dataType', e.target.value as AttributeDataType)}>
                      {TYPES.map((d) => <option key={d} value={d}>{typeLabel(locale, d)}</option>)}
                    </Select>
                  </Field>
                  <Field label={t(locale, 'Unit (optional)', 'একক (ঐচ্ছিক)')} htmlFor="attr-unit"
                    hint={t(locale, 'For example kg, GB, inch.', 'যেমন kg, GB, inch।')}>
                    <Input id="attr-unit" value={draft.unit} maxLength={12} onChange={(e) => set('unit', e.target.value)} />
                  </Field>
                </div>
                <div className="grid gap-x-4 sm:grid-cols-2">
                  <CheckboxField label={t(locale, 'Required for listings', 'তালিকাভুক্তিতে আবশ্যক')} checked={draft.isRequired}
                    onChange={(e) => set('isRequired', e.target.checked)} />
                  <CheckboxField label={t(locale, 'Varies by variant', 'ভ্যারিয়েন্ট অনুযায়ী বদলায়')} checked={draft.isVariant}
                    onChange={(e) => set('isVariant', e.target.checked)} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={busy}>{t(locale, 'Save', 'সংরক্ষণ')}</Button>
                  <Button variant="secondary" onClick={() => setEditing(null)}>{t(locale, 'Cancel', 'বাতিল')}</Button>
                </div>
              </form>
            </Card>
          )}

          {attributes === null && <Feedback kind="loading">{t(locale, 'Loading attributes…', 'অ্যাট্রিবিউট লোড হচ্ছে…')}</Feedback>}
          {attributes?.length === 0 && !error && (
            <Feedback kind="empty">{t(locale, 'This category has no attributes yet.', 'এই ক্যাটাগরিতে এখনো কোনো অ্যাট্রিবিউট নেই।')}</Feedback>
          )}

          <ul className="space-y-2">
            {(attributes ?? []).map((a) => (
              <li key={a.id} className="rounded-2xl border border-border bg-surface p-3 sm:p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words font-semibold">{locale === 'bn' ? a.labelBn : a.labelEn}</p>
                    <p className="break-words text-sm text-muted"><code>{a.key}</code></p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge>{typeLabel(locale, a.dataType)}</Badge>
                    {a.unit && <Badge>{a.unit}</Badge>}
                    {a.isRequired && <Badge tone="brand">{t(locale, 'Required', 'আবশ্যক')}</Badge>}
                    {a.isVariant && <Badge tone="brand">{t(locale, 'Variant', 'ভ্যারিয়েন্ট')}</Badge>}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" disabled={busy} onClick={() => openForm(a)}>{t(locale, 'Edit', 'সম্পাদনা')}</Button>
                  {confirmDeleteId === a.id ? (
                    <>
                      <Button size="sm" variant="danger" disabled={busy}
                        onClick={() => run(() => adminAttributesApi.remove(a.id), t(locale, 'Attribute deleted.', 'অ্যাট্রিবিউট মোছা হয়েছে।'))}>
                        {t(locale, 'Confirm delete', 'মোছা নিশ্চিত করুন')}
                      </Button>
                      <Button size="sm" variant="quiet" onClick={() => setConfirmDeleteId(null)}>{t(locale, 'Cancel', 'বাতিল')}</Button>
                    </>
                  ) : (
                    <Button size="sm" variant="danger" disabled={busy} onClick={() => setConfirmDeleteId(a.id)}>{t(locale, 'Delete', 'মুছুন')}</Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
