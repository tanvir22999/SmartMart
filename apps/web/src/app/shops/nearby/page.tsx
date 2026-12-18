import { NearbyShopsPage } from '../../../components/catalogue/NearbyShopsPage';
import { LocaleProvider } from '../../../components/i18n/LocaleProvider';

export default function Page() {
  return <LocaleProvider><NearbyShopsPage /></LocaleProvider>;
}
