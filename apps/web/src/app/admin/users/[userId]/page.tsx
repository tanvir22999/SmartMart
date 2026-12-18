import { Suspense } from 'react';
import { AdminCustomerDetailPage } from '../../../../components/admin/AdminCustomerDetailPage';

export default function Page() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-5xl p-6">Loading customer…</main>}>
      <AdminCustomerDetailPage />
    </Suspense>
  );
}
