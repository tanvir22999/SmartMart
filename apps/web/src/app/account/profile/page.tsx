import { CatalogueShell } from '../../../components/catalogue/CatalogueShell';
import { CustomerProfile } from '../../../components/customer/CustomerProfile';

export default function Page() {
  return (
    <CatalogueShell initialLocale="bn" variant="marketplace">
      <CustomerProfile />
    </CatalogueShell>
  );
}
