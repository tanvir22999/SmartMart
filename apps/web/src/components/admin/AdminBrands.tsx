'use client';

import React, { Suspense } from 'react';
import { CatalogueShell } from '../catalogue/CatalogueShell';
import { useLocale } from '../i18n/LocaleProvider';
import { BrandManager } from './BrandManager';

function Content() {
  const { locale } = useLocale();
  return <BrandManager locale={locale} />;
}

export function AdminBrands() {
  return (
    <CatalogueShell variant="admin">
      <Suspense fallback={null}>
        <Content />
      </Suspense>
    </CatalogueShell>
  );
}
