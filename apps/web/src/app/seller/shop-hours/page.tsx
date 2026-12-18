import { ShopHoursPage } from '../../../components/catalogue/ShopHoursPage';
import { LocaleProvider } from '../../../components/i18n/LocaleProvider';

export default function Page() {
  return <LocaleProvider><ShopHoursPage /></LocaleProvider>;
}
