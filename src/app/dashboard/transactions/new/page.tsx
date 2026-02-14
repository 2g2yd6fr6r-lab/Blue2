import { getServerSession } from 'next-auth';
import { authOptions, getUserEntities } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { TransactionForm } from '@/components/forms/transaction-form';

export default async function NewTransactionPage({
  searchParams,
}: {
  searchParams: Promise<{ entityId?: string; assetId?: string }>;
}) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    redirect('/login');
  }

  if (session.user.role === 'VIEWER') {
    redirect('/dashboard/transactions');
  }

  const entities = await getUserEntities(session.user.id);

  if (entities.length === 0) {
    redirect('/dashboard/entities/new');
  }

  const params = await searchParams;

  return (
    <div className="max-w-2xl mx-auto">
      <TransactionForm
        entities={entities}
        defaultEntityId={params.entityId}
        defaultAssetId={params.assetId}
      />
    </div>
  );
}
