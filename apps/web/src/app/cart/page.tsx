import { CatalogueShell } from '../../components/catalogue/CatalogueShell';
import { ShoppingCart } from '../../components/customer/ShoppingCart';

export default function CartPage() {
  return (
    <CatalogueShell initialLocale="bn" variant="marketplace">
      <ShoppingCart />
    </CatalogueShell>
  );
}
