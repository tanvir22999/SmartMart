import { AdminCustomerDetailPage } from '../../../../components/admin/AdminCustomerDetailPage';

export default async function Page({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  return <AdminCustomerDetailPage customerId={userId} />;
}
