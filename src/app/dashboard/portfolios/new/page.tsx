import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { PortfolioForm } from '@/components/forms/portfolio-form';

export default async function NewPortfolioPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    redirect('/login');
  }

  if (session.user.role === 'VIEWER') {
    redirect('/dashboard/portfolios');
  }

  return (
    <div className="max-w-2xl mx-auto">
      <PortfolioForm mode="create" />
    </div>
  );
}
