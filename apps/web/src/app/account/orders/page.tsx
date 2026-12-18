import { CatalogueShell } from '../../../components/catalogue/CatalogueShell';
import { CustomerOrders } from '../../../components/customer/CustomerOrders';

export default function CustomerOrderHistoryPage() {
  return (
    <CatalogueShell initialLocale="bn" variant="marketplace">
      <CustomerOrders />
    </CatalogueShell>
  );
}
