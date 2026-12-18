import { Suspense } from 'react';
import { PublicShopPage } from '../../../components/catalogue/PublicShopPage';
import { LocaleProvider } from '../../../components/i18n/LocaleProvider';

export default function Page() {
  return (
    <LocaleProvider>
      <Suspense fallback={<main className="mx-auto max-w-6xl px-4 py-10 text-sm text-slate-600" role="status">Loading shop details…</main>}>
        <PublicShopPage />
      </Suspense>
    </LocaleProvider>
  );
}
