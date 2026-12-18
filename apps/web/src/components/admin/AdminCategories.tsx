'use client';

import React from 'react';
import { CatalogueShell } from '../catalogue/CatalogueShell';
import { useLocale } from '../i18n/LocaleProvider';
import { CategoryManager } from './CategoryManager';

function Content() {
  const { locale } = useLocale();
  return <CategoryManager locale={locale} />;
}

export function AdminCategories() {
  return (
    <CatalogueShell variant="admin">
      <Content />
    </CatalogueShell>
  );
}
