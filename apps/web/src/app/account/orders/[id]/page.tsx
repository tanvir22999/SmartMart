import { CatalogueShell } from '../../../../components/catalogue/CatalogueShell';
import { CustomerOrders } from '../../../../components/customer/CustomerOrders';

export default async function CustomerOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <CatalogueShell initialLocale="bn" variant="marketplace">
      <CustomerOrders orderId={id} />
    </CatalogueShell>
  );
}
