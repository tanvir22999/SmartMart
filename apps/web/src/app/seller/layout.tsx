import type { ReactNode } from 'react';
import { LocaleProvider } from '../../components/i18n/LocaleProvider';

export default function SellerLayout({ children }: { children: ReactNode }) {
  return <LocaleProvider>{children}</LocaleProvider>;
}
