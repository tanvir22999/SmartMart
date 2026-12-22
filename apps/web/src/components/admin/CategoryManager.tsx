'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, type Locale } from '../../lib/api-client';
import {
  adminCategoriesApi, type AdminCategory, type CategoryInput, type CategoryUpdate,
} from '../../lib/admin-catalogue';
import { buildCategoryTree, flattenTree, productTargets, reorderedIds, type CategoryTreeNode } from '../../lib/category-tree';
import { Button, Card, Feedback, Field, Select } from '../ui/primitives';
import { CategoryForm, type CategoryFormMode } from './CategoryForm';
import { CategoryRow } from './CategoryRow';

const t = (locale: Locale, en: string, bn: string) => (locale === 'bn' ? bn : en);

/** FR-ADM-010: admin category tree (add, edit, order, deactivate, delete unused). */
export function CategoryManager({ locale }: { locale: Locale }) {
  const [rows, setRows] = useState<AdminCategory[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState<CategoryFormMode | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [moving, setMoving] = useState<CategoryTreeNode | null>(null);
  const [target, setTarget] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let active = true;
    adminCategoriesApi
      .list()
      .then((list) => { if (active) { setRows(Array.isArray(list) ? list : []); setError(null); } })
      .catch((err: unknown) => {
        if (!active) return;
        setRows([]);
        setError(
          err instanceof ApiError && (err.status === 401 || err.status === 403)
            ? t(locale, 'Sign in with an administrator account to manage categories.', 'ক্যাটাগরি পরিচালনা করতে অ্যাডমিন অ্যাকাউন্টে সাইন ইন করুন।')
            : err instanceof ApiError ? err.message : t(locale, 'Could not load categories.', 'ক্যাটাগরি লোড করা যায়নি।'),
        );
      });
    return () => { active = false; };
  }, [reloadKey, locale]);

  const tree = useMemo(() => buildCategoryTree(rows ?? []), [rows]);
  const flat = useMemo(() => flattenTree(tree), [tree]);

  const run = async (action: () => Promise<unknown>, success: string, closeForm = false) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(success);
      if (closeForm) setForm(null);
      setMoving(null);
      setConfirmDeleteId(null);
      reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(locale, 'The change could not be saved.', 'পরিবর্তন সংরক্ষণ করা যায়নি।'));
      if (err instanceof ApiError && err.status === 409) reload();
    } finally {
      setBusy(false);
    }
  };

  const siblingsOf = (node: CategoryTreeNode) => flat.filter((n) => n.parentId === node.parentId);
  const move = (node: CategoryTreeNode, direction: -1 | 1) => {
    const ids = reorderedIds(siblingsOf(node), node.id, direction);
    if (ids) void run(() => adminCategoriesApi.reorder(node.parentId, ids), t(locale, 'Order saved.', 'ক্রম সংরক্ষিত হয়েছে।'));
  };

  const create = (input: CategoryInput) =>
    run(() => adminCategoriesApi.create(input), t(locale, `“${input.nameEn}” added.`, `“${input.nameBn}” যোগ হয়েছে।`), true);
  const update = (id: string, patch: CategoryUpdate) =>
    run(() => adminCategoriesApi.update(id, patch), t(locale, 'Category saved.', 'ক্যাটাগরি সংরক্ষিত হয়েছে।'), true);

  return (
    <section aria-labelledby="categories-title" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 id="categories-title" className="text-2xl font-extrabold tracking-tight">
            {t(locale, 'Categories', 'ক্যাটাগরি')}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            {t(locale, 'Up to three levels. A category that is in use is moved or deactivated, never deleted.',
              'সর্বোচ্চ তিন স্তর। ব্যবহৃত ক্যাটাগরি মোছা যায় না, সরাতে বা নিষ্ক্রিয় করতে হয়।')}
          </p>
        </div>
        <Button onClick={() => setForm({ kind: 'create' })} disabled={busy}>
          {t(locale, 'Add category', 'ক্যাটাগরি যোগ করুন')}
        </Button>
      </div>

      {error && <Feedback kind="error">{error}</Feedback>}
      {notice && <Feedback kind="success">{notice}</Feedback>}

      {form && (
        <CategoryForm
          key={form.kind === 'edit' ? form.category.id : `new-${form.parentId ?? 'root'}`}
          locale={locale} mode={form} tree={tree} saving={busy}
          onCreate={create} onUpdate={update} onCancel={() => setForm(null)}
        />
      )}

      {rows === null && <Feedback kind="loading">{t(locale, 'Loading categories…', 'ক্যাটাগরি লোড হচ্ছে…')}</Feedback>}
      {rows?.length === 0 && !error && (
        <Feedback kind="empty">{t(locale, 'No categories yet. Add the first one.', 'এখনো কোনো ক্যাটাগরি নেই। প্রথমটি যোগ করুন।')}</Feedback>
      )}

      {moving && (
        <Card className="space-y-3 p-4">
          <h2 className="text-lg font-bold">
            {t(locale, `Move products out of “${moving.nameEn}”`, `“${moving.nameBn}” থেকে পণ্য সরান`)}
          </h2>
          <Field label={t(locale, 'Move all products to', 'সব পণ্য সরানো হবে')} htmlFor="move-target"
            hint={t(locale, 'Only active categories without subcategories are listed.', 'শুধু সক্রিয় ও উপ-ক্যাটাগরিহীন ক্যাটাগরি দেখানো হয়েছে।')}>
            <Select id="move-target" value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">{t(locale, 'Choose a category', 'ক্যাটাগরি বাছুন')}</option>
              {productTargets(tree, moving.id).map((c) => (
                <option key={c.id} value={c.id}>{locale === 'bn' ? c.nameBn : c.nameEn}</option>
              ))}
            </Select>
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy || !target}
              onClick={() => run(() => adminCategoriesApi.moveProducts(moving.id, target), t(locale, 'Products moved.', 'পণ্য সরানো হয়েছে।'))}>
              {t(locale, 'Move products', 'পণ্য সরান')}
            </Button>
            <Button variant="secondary" onClick={() => setMoving(null)}>{t(locale, 'Cancel', 'বাতিল')}</Button>
          </div>
        </Card>
      )}

      <ul className="space-y-2">
        {flat.map((node) => (
          <CategoryRow
            key={node.id} node={node} locale={locale} busy={busy}
            confirmingDelete={confirmDeleteId === node.id}
            onEdit={() => setForm({ kind: 'edit', category: node })}
            onAddChild={() => setForm({ kind: 'create', parentId: node.id })}
            onToggleActive={() =>
              run(() => adminCategoriesApi.update(node.id, { isActive: !node.isActive }),
                node.isActive ? t(locale, 'Category deactivated.', 'ক্যাটাগরি নিষ্ক্রিয় হয়েছে।') : t(locale, 'Category reactivated.', 'ক্যাটাগরি সক্রিয় হয়েছে।'))}
            onAskDelete={() => setConfirmDeleteId(node.id)}
            onConfirmDelete={() => run(() => adminCategoriesApi.remove(node.id), t(locale, 'Category deleted.', 'ক্যাটাগরি মোছা হয়েছে।'))}
            onCancelDelete={() => setConfirmDeleteId(null)}
            onMove={(direction) => move(node, direction)}
            canMoveUp={siblingsOf(node)[0]?.id !== node.id}
            canMoveDown={siblingsOf(node).at(-1)?.id !== node.id}
            onMoveProducts={() => { setTarget(''); setMoving(node); }}
          />
        ))}
      </ul>
    </section>
  );
}
