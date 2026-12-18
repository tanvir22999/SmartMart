import { LocaleProvider } from '../../../components/i18n/LocaleProvider';
import { AdminDashboardPage } from '../../../components/admin/AdminDashboardPage';

export default function Page() {
  return <LocaleProvider><AdminDashboardPage /></LocaleProvider>;
}
