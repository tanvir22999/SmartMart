import { CatalogueShell } from '../../../../components/catalogue/CatalogueShell';
import { CustomerAddresses } from '../../../../components/customer/CustomerAddresses';

export default function DeliveryAddressesPage() {
  return (
    <CatalogueShell initialLocale="bn" variant="marketplace">
      <CustomerAddresses />
    </CatalogueShell>
  );
}
