import { PublicShopPage } from '../../../../components/catalogue/PublicShopPage';
import { LocaleProvider } from '../../../../components/i18n/LocaleProvider';

export default function Page() {
  return <LocaleProvider><PublicShopPage /></LocaleProvider>;
}
