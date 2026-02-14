import { getServerSession } from 'next-auth';
import { authOptions, getUserEntities, checkEntityAccess } from '@/lib/auth';
import { redirect, notFound } from 'next/navigation';
import prisma from '@/lib/prisma';
import { AssetForm } from '@/components/forms/asset-form';

async function getAsset(assetId: string) {
  return prisma.asset.findUnique({
    where: { id: assetId },
    include: {
      entity: true,
    },
  });
}

export default async function EditAssetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    redirect('/login');
  }

  // Viewers cannot edit
  if (session.user.role === 'VIEWER') {
    redirect('/dashboard/assets');
  }

  const { id } = await params;

  // Fetch the asset
  const asset = await getAsset(id);
  if (!asset) {
    notFound();
  }

  // Check user has access to this asset's entity
  const hasAccess = await checkEntityAccess(session.user.id, asset.entityId);
  if (!hasAccess) {
    redirect('/dashboard/assets');
  }

  // Get user's entities for the portfolio selector
  const entities = await getUserEntities(session.user.id);

  if (entities.length === 0) {
    redirect('/dashboard/portfolios/new');
  }

  return (
    <div className="max-w-2xl mx-auto">
      <AssetForm
        mode="edit"
        asset={asset}
        entities={entities}
        redirectTo={`/dashboard/assets/${id}`}
      />
    </div>
  );
}
