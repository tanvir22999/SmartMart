'use client';

import React, { Suspense } from 'react';
import { CatalogueShell } from '../catalogue/CatalogueShell';
import { useLocale } from '../i18n/LocaleProvider';
import { AttributeManager } from './AttributeManager';

function Content() {
  const { locale } = useLocale();
  return <AttributeManager locale={locale} />;
}

export function AdminAttributes() {
  return (
    <CatalogueShell variant="admin">
      <Suspense fallback={null}>
        <Content />
      </Suspense>
    </CatalogueShell>
  );
}
