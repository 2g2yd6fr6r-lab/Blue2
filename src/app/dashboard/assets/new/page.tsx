import { getServerSession } from 'next-auth';
import { authOptions, getUserEntities } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { AssetForm } from '@/components/forms/asset-form';

export default async function NewAssetPage({
  searchParams,
}: {
  searchParams: Promise<{ entityId?: string }>;
}) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    redirect('/login');
  }

  if (session.user.role === 'VIEWER') {
    redirect('/dashboard/assets');
  }

  const entities = await getUserEntities(session.user.id);

  if (entities.length === 0) {
    redirect('/dashboard/portfolios/new');
  }

  const params = await searchParams;

  // If we came from a portfolio, redirect back there after creation
  const redirectTo = params.entityId
    ? `/dashboard/portfolios/${params.entityId}`
    : undefined;

  return (
    <div className="max-w-2xl mx-auto">
      <AssetForm
        mode="create"
        entities={entities}
        defaultEntityId={params.entityId}
        redirectTo={redirectTo}
      />
    </div>
  );
}
