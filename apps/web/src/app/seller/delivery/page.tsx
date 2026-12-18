import { CatalogueShell } from '../../../components/catalogue/CatalogueShell';
import { DeliverySettingsPage } from '../../../components/seller/DeliverySettingsPage';

export default function Page() {
  return (
    <CatalogueShell variant="seller">
      <DeliverySettingsPage />
    </CatalogueShell>
  );
}
