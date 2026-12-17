import { Suspense } from 'react';
import { ProductPage } from '../../../components/catalogue/ProductPage';

async function ResolvedProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProductPage id={id} />;
}

export default function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Dynamic route params are runtime data with Cache Components enabled.
  // Keep the await below a Suspense boundary so Next can prerender a shell.
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-7xl px-4 py-6" role="status">
          Loading product…
        </main>
      }
    >
      <ResolvedProductPage params={params} />
    </Suspense>
  );
}
