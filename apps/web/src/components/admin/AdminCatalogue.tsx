'use client';

import React from 'react';
import { CatalogueShell } from '../catalogue/CatalogueShell';
import { useLocale } from '../i18n/LocaleProvider';
import { ProductReviewQueue } from './ProductReviewQueue';

function Content() {
  const { locale } = useLocale();
  return <ProductReviewQueue locale={locale} />;
}

export function AdminCatalogue() {
  return (
    <CatalogueShell variant="admin">
      <Content />
    </CatalogueShell>
  );
}
