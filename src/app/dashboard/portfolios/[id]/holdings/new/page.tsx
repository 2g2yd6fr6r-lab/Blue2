import { getServerSession } from 'next-auth';
import { authOptions, checkEntityAccess, checkEntityWriteAccess } from '@/lib/auth';
import { redirect, notFound } from 'next/navigation';
import prisma from '@/lib/prisma';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { AddHoldingForm } from '@/components/forms/add-holding-form';

async function getPortfolioWithAssets(portfolioId: string) {
  const portfolio = await prisma.entity.findUnique({
    where: { id: portfolioId },
    include: {
      assets: {
        where: { isActive: true },
        orderBy: { name: 'asc' },
      },
    },
  });

  return portfolio;
}

export default async function AddHoldingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect('/login');

  const { id } = await params;

  const hasAccess = await checkEntityAccess(session.user.id, id);
  if (!hasAccess) redirect('/dashboard/portfolios');

  const hasWriteAccess = await checkEntityWriteAccess(session.user.id, id);
  if (!hasWriteAccess) redirect(`/dashboard/portfolios/${id}`);

  const portfolio = await getPortfolioWithAssets(id);
  if (!portfolio) notFound();

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-4">
        <Link href={`/dashboard/portfolios/${id}`}>
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Add Holding</h2>
          <p className="text-muted-foreground">
            Add a new investment to {portfolio.name}
          </p>
        </div>
      </div>

      <div className="max-w-2xl">
        <AddHoldingForm
          portfolioId={id}
          portfolioName={portfolio.name}
          existingAssets={portfolio.assets}
        />
      </div>
    </div>
  );
}
