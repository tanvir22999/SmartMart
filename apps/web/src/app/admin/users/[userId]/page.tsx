import { connection } from 'next/server';
import { AdminCustomerDetailPage } from '../../../../components/admin/AdminCustomerDetailPage';

export default async function Page({ params }: { params: Promise<{ userId: string }> }) {
  await connection();
  const { userId } = await params;
  return <AdminCustomerDetailPage customerId={userId} />;
}
