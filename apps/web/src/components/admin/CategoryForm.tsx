'use client';

import React, { useId, useState } from 'react';
import type { Locale } from '../../lib/api-client';
import type { CategoryInput, CategoryUpdate } from '../../lib/admin-catalogue';
import { canAddChild, flattenTree, isValidSlug, suggestSlug, validParents, type CategoryTreeNode } from '../../lib/category-tree';
import { Button, Card, CheckboxField, Field, Input, Select } from '../ui/primitives';

const t = (locale: Locale, en: string, bn: string) => (locale === 'bn' ? bn : en);

export type CategoryFormMode =
  | { kind: 'create'; parentId?: string }
  | { kind: 'edit'; category: CategoryTreeNode };

interface Props {
  locale: Locale;
  mode: CategoryFormMode;
  tree: CategoryTreeNode[];
  saving: boolean;
  onCreate: (input: CategoryInput) => void;
  onUpdate: (id: string, patch: CategoryUpdate) => void;
  onCancel: () => void;
}

/** Create or edit one category. The slug is fixed after creation; the parent can be changed (a move). */
export function CategoryForm({ locale, mode, tree, saving, onCreate, onUpdate, onCancel }: Props) {
  const uid = useId();
  const editing = mode.kind === 'edit' ? mode.category : null;
  const [nameEn, setNameEn] = useState(editing?.nameEn ?? '');
  const [nameBn, setNameBn] = useState(editing?.nameBn ?? '');
  const [slug, setSlug] = useState(editing?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(false);
  const [parentId, setParentId] = useState(mode.kind === 'create' ? mode.parentId ?? '' : editing?.parentId ?? '');
  const [perishable, setPerishable] = useState(editing?.isPerishable ?? false);
  const [restricted, setRestricted] = useState(editing?.isRestricted ?? false);
  const [active, setActive] = useState(editing?.isActive ?? true);
  const [sortOrder, setSortOrder] = useState(String(editing?.sortOrder ?? 0));
  const [error, setError] = useState<string | null>(null);

  const parents = editing ? validParents(tree, editing) : flattenTree(tree).filter(canAddChild);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const order = Number(sortOrder);
    if (!nameEn.trim() || !nameBn.trim()) {
      setError(t(locale, 'Enter the name in English and Bangla.', 'ইংরেজি ও বাংলা উভয় নাম লিখুন।'));
      return;
    }
    if (!Number.isInteger(order) || order < 0) {
      setError(t(locale, 'Sort order must be a whole number, 0 or more.', 'ক্রম অবশ্যই ০ বা তার বেশি পূর্ণসংখ্যা হতে হবে।'));
      return;
    }
    if (editing) {
      setError(null);
      onUpdate(editing.id, {
        nameEn: nameEn.trim(), nameBn: nameBn.trim(), isPerishable: perishable,
        isRestricted: restricted, isActive: active, sortOrder: order,
        // Only sent when it changes, so a plain edit never triggers a move.
        ...((editing.parentId ?? '') !== parentId ? { parentId: parentId || null } : {}),
      });
      return;
    }
    if (!isValidSlug(slug)) {
      setError(t(locale, 'The slug must be lowercase letters and digits joined by dashes.', 'স্লাগে শুধু ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও ড্যাশ ব্যবহার করুন।'));
      return;
    }
    setError(null);
    onCreate({
      nameEn: nameEn.trim(), nameBn: nameBn.trim(), slug, ...(parentId ? { parentId } : {}),
      isPerishable: perishable, isRestricted: restricted, sortOrder: order,
    });
  };

  const title = editing
    ? t(locale, `Edit “${editing.nameEn}”`, `“${editing.nameBn}” সম্পাদনা`)
    : t(locale, 'Add category', 'ক্যাটাগরি যোগ করুন');

  return (
    <Card className="motion-safe:animate-[fadeIn_.2s_ease-out] p-4 sm:p-5">
      <form onSubmit={submit} noValidate aria-labelledby={`${uid}-title`} className="space-y-4">
        <h2 id={`${uid}-title`} className="text-lg font-bold">{title}</h2>
        {error && <p role="alert" className="rounded-xl bg-danger-50 p-3 text-sm text-danger-800">{error}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t(locale, 'Name (English)', 'নাম (ইংরেজি)')} htmlFor={`${uid}-en`}>
            <Input id={`${uid}-en`} value={nameEn} maxLength={80} required
              onChange={(e) => {
                setNameEn(e.target.value);
                if (!editing && !slugTouched) setSlug(suggestSlug(e.target.value));
              }} />
          </Field>
          <Field label={t(locale, 'Name (Bangla)', 'নাম (বাংলা)')} htmlFor={`${uid}-bn`}>
            <Input id={`${uid}-bn`} value={nameBn} maxLength={80} required lang="bn" onChange={(e) => setNameBn(e.target.value)} />
          </Field>
          {!editing && (
            <>
              <Field label={t(locale, 'Slug', 'স্লাগ')} htmlFor={`${uid}-slug`}
                hint={t(locale, 'Used in links; cannot be changed later.', 'লিংকে ব্যবহৃত হয়; পরে বদলানো যায় না।')}>
                <Input id={`${uid}-slug`} value={slug} maxLength={80} required autoCapitalize="none" spellCheck={false}
                  onChange={(e) => { setSlugTouched(true); setSlug(e.target.value); }} />
              </Field>
            </>
          )}
          <Field label={t(locale, 'Parent category', 'মূল ক্যাটাগরি')} htmlFor={`${uid}-parent`}
            hint={t(locale, 'Up to 3 levels.', 'সর্বোচ্চ ৩ স্তর।')}>
            <Select id={`${uid}-parent`} value={parentId} onChange={(e) => setParentId(e.target.value)}>
              <option value="">{t(locale, 'None (top level)', 'নেই (শীর্ষ স্তর)')}</option>
              {parents.map((p) => (
                <option key={p.id} value={p.id}>{`${'— '.repeat(p.depth - 1)}${locale === 'bn' ? p.nameBn : p.nameEn}`}</option>
              ))}
            </Select>
          </Field>
          <Field label={t(locale, 'Sort order', 'ক্রম')} htmlFor={`${uid}-order`}
            hint={t(locale, 'Lower numbers appear first.', 'ছোট সংখ্যা আগে দেখায়।')}>
            <Input id={`${uid}-order`} type="number" inputMode="numeric" min={0} step={1} value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)} />
          </Field>
        </div>
        <div className="grid gap-x-4 sm:grid-cols-3">
          <CheckboxField label={t(locale, 'Perishable goods', 'পচনশীল পণ্য')} checked={perishable} onChange={(e) => setPerishable(e.target.checked)} />
          <CheckboxField label={t(locale, 'Restricted', 'সীমাবদ্ধ')} checked={restricted} onChange={(e) => setRestricted(e.target.checked)} />
          {editing && (
            <CheckboxField label={t(locale, 'Active', 'সক্রিয়')} checked={active} onChange={(e) => setActive(e.target.checked)} />
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={saving}>
            {saving ? t(locale, 'Saving…', 'সংরক্ষণ হচ্ছে…') : t(locale, 'Save', 'সংরক্ষণ')}
          </Button>
          <Button variant="secondary" onClick={onCancel}>{t(locale, 'Cancel', 'বাতিল')}</Button>
        </div>
      </form>
    </Card>
  );
}
