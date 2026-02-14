import { getServerSession } from 'next-auth';
import { authOptions, getUserEntities } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { PriceForm } from '@/components/forms/price-form';

export default async function NewPricePage({
  searchParams,
}: {
  searchParams: Promise<{ assetId?: string }>;
}) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    redirect('/login');
  }

  if (session.user.role === 'VIEWER') {
    redirect('/dashboard/pricing');
  }

  const entities = await getUserEntities(session.user.id);

  if (entities.length === 0) {
    redirect('/dashboard/entities/new');
  }

  const params = await searchParams;

  return (
    <div className="max-w-2xl mx-auto">
      <PriceForm entities={entities} defaultAssetId={params.assetId} />
    </div>
  );
}
