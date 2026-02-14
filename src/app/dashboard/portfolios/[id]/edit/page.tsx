import { getServerSession } from 'next-auth';
import { authOptions, checkEntityWriteAccess } from '@/lib/auth';
import { redirect, notFound } from 'next/navigation';
import prisma from '@/lib/prisma';
import { PortfolioForm } from '@/components/forms/portfolio-form';

export default async function EditPortfolioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect('/login');

  const { id } = await params;

  const hasWriteAccess = await checkEntityWriteAccess(session.user.id, id);
  if (!hasWriteAccess) redirect('/dashboard/portfolios');

  const portfolio = await prisma.entity.findUnique({
    where: { id },
  });

  if (!portfolio) notFound();

  return (
    <div className="max-w-2xl mx-auto">
      <PortfolioForm entity={portfolio} mode="edit" />
    </div>
  );
}
