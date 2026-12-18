import { LocaleProvider } from '../../../components/i18n/LocaleProvider';
import { SiteHeader } from '../../../components/common/SiteHeader';
import { DeliverySettingsPage } from '../../../components/seller/DeliverySettingsPage';

export default function Page() {
  return (
    <LocaleProvider>
      <div className="min-h-screen bg-background text-foreground">
        <SiteHeader variant="seller" />
        <DeliverySettingsPage />
      </div>
    </LocaleProvider>
  );
}
