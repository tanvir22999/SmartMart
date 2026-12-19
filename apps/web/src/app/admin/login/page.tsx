import { LocaleProvider } from '../../../components/i18n/LocaleProvider';
import { AdminLoginPage } from '../../../components/admin/AdminLoginPage';

export default function Page() {
  return <LocaleProvider><AdminLoginPage /></LocaleProvider>;
}
