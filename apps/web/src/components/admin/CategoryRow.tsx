'use client';

import React from 'react';
import type { Locale } from '../../lib/api-client';
import { canAddChild, type CategoryTreeNode } from '../../lib/category-tree';
import { Badge, Button, buttonClasses } from '../ui/primitives';

const t = (locale: Locale, en: string, bn: string) => (locale === 'bn' ? bn : en);

interface Props {
  node: CategoryTreeNode;
  locale: Locale;
  busy: boolean;
  confirmingDelete: boolean;
  onEdit: () => void;
  onAddChild: () => void;
  onToggleActive: () => void;
  onAskDelete: () => void;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
  onMove: (direction: -1 | 1) => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveProducts: () => void;
}

/** One category line: names, state badges and the actions that are allowed for it. */
export function CategoryRow({
  node, locale, busy, confirmingDelete, onEdit, onAddChild, onToggleActive, onAskDelete, onConfirmDelete, onCancelDelete,
  onMove, canMoveUp, canMoveDown, onMoveProducts,
}: Props) {
  const primary = locale === 'bn' ? node.nameBn : node.nameEn;
  const secondary = locale === 'bn' ? node.nameEn : node.nameBn;
  return (
    <li
      className="motion-safe:animate-[fadeIn_.2s_ease-out]"
      // Indent is capped so three levels never overflow a 320px screen.
      style={{ paddingInlineStart: `${(node.depth - 1) * 0.75}rem` }}
    >
      <div className={`rounded-2xl border border-border bg-surface p-3 sm:p-4 ${node.isActive ? '' : 'opacity-80'}`}>
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <div className="min-w-0">
            <p className="break-words font-semibold">{primary}</p>
            <p className="break-words text-sm text-muted">
              <span lang={locale === 'bn' ? 'en' : 'bn'}>{secondary}</span> · <code>{node.slug}</code>
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {!node.isActive && <Badge tone="warning">{t(locale, 'Inactive', 'নিষ্ক্রিয়')}</Badge>}
            {node.isRestricted && <Badge tone="danger">{t(locale, 'Restricted', 'সীমাবদ্ধ')}</Badge>}
            {node.isPerishable && <Badge tone="brand">{t(locale, 'Perishable', 'পচনশীল')}</Badge>}
            <Badge>{t(locale, `${node.productCount} products`, `${node.productCount}টি পণ্য`)}</Badge>
            <Badge>{t(locale, `${node.attributeCount} attributes`, `${node.attributeCount}টি অ্যাট্রিবিউট`)}</Badge>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={busy} onClick={onEdit}>{t(locale, 'Edit', 'সম্পাদনা')}</Button>
          {canAddChild(node) && (
            <Button size="sm" variant="secondary" disabled={busy} onClick={onAddChild}>
              {t(locale, 'Add subcategory', 'উপ-ক্যাটাগরি যোগ')}
            </Button>
          )}
          <Button size="sm" variant="secondary" disabled={busy || !canMoveUp} onClick={() => onMove(-1)}
            aria-label={t(locale, `Move ${primary} up`, `${primary} উপরে সরান`)}>↑</Button>
          <Button size="sm" variant="secondary" disabled={busy || !canMoveDown} onClick={() => onMove(1)}
            aria-label={t(locale, `Move ${primary} down`, `${primary} নিচে সরান`)}>↓</Button>
          <a href={`/admin/attributes?category=${encodeURIComponent(node.id)}`} className={buttonClasses({ size: 'sm', variant: 'secondary' })}>
            {t(locale, 'Attributes', 'অ্যাট্রিবিউট')}
          </a>
          {node.productCount > 0 && (
            <Button size="sm" variant="secondary" disabled={busy} onClick={onMoveProducts}>
              {t(locale, 'Move products', 'পণ্য সরান')}
            </Button>
          )}
          <Button size="sm" variant="secondary" disabled={busy} onClick={onToggleActive}>
            {node.isActive ? t(locale, 'Deactivate', 'নিষ্ক্রিয় করুন') : t(locale, 'Reactivate', 'সক্রিয় করুন')}
          </Button>
          {node.deletable && !confirmingDelete && (
            <Button size="sm" variant="danger" disabled={busy} onClick={onAskDelete}>{t(locale, 'Delete', 'মুছুন')}</Button>
          )}
          {confirmingDelete && (
            <>
              <Button size="sm" variant="danger" disabled={busy} onClick={onConfirmDelete}>
                {t(locale, 'Confirm delete', 'মোছা নিশ্চিত করুন')}
              </Button>
              <Button size="sm" variant="quiet" onClick={onCancelDelete}>{t(locale, 'Cancel', 'বাতিল')}</Button>
            </>
          )}
        </div>
        {!node.deletable && (
          <p className="mt-2 text-xs text-muted">
            {t(locale, 'In use (products, subcategories or sellers): deactivate instead of deleting.',
              'ব্যবহৃত হচ্ছে (পণ্য, উপ-ক্যাটাগরি বা বিক্রেতা): মোছার বদলে নিষ্ক্রিয় করুন।')}
          </p>
        )}
      </div>
    </li>
  );
}
