import { CatalogueShell } from '../../components/catalogue/CatalogueShell';
import { CheckoutPage } from '../../components/customer/CheckoutPage';

export default function CheckoutRoute() {
  return (
    <CatalogueShell initialLocale="bn" variant="marketplace">
      <CheckoutPage />
    </CatalogueShell>
  );
}
