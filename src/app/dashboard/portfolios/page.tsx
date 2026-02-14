import { getServerSession } from 'next-auth';
import { authOptions, getUserEntities } from '@/lib/auth';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Building2, User, Briefcase } from 'lucide-react';
import prisma from '@/lib/prisma';
import { cn, formatCurrency } from '@/lib/utils';

const portfolioTypeIcons = {
  TRUST: Building2,
  COMPANY: Briefcase,
  PERSONAL: User,
};

const portfolioTypeBadge = {
  TRUST: 'secondary',
  COMPANY: 'default',
  PERSONAL: 'outline',
} as const;

async function getPortfoliosWithStats(userId: string) {
  const entities = await getUserEntities(userId);
  const entityIds = entities.map((e) => e.id);

  const portfolios = await prisma.entity.findMany({
    where: { id: { in: entityIds } },
    include: {
      _count: {
        select: {
          positions: true,
        },
      },
      positions: {
        include: {
          asset: {
            include: {
              priceHistory: {
                orderBy: { date: 'desc' },
                take: 1,
              },
            },
          },
        },
      },
    },
  });

  // Calculate value for each portfolio
  return portfolios.map((portfolio) => {
    let totalValue = 0;
    let totalCost = 0;

    for (const position of portfolio.positions) {
      const quantity = Number(position.quantity);
      const avgCost = Number(position.averageCost);
      const latestPrice = position.asset.priceHistory[0]?.price
        ? Number(position.asset.priceHistory[0].price)
        : avgCost;

      totalValue += quantity * latestPrice;
      totalCost += quantity * avgCost;
    }

    return {
      ...portfolio,
      totalValue,
      totalCost,
      gain: totalValue - totalCost,
      gainPercentage: totalCost > 0 ? ((totalValue - totalCost) / totalCost) * 100 : 0,
    };
  });
}

export default async function PortfoliosPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;

  const portfolios = await getPortfoliosWithStats(session.user.id);
  const canCreate = session.user.role !== 'VIEWER';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Portfolios</h2>
          <p className="text-muted-foreground">
            Manage your trusts, companies, and personal portfolios
          </p>
        </div>
        {canCreate && (
          <Link href="/dashboard/portfolios/new">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Portfolio
            </Button>
          </Link>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Portfolios</CardTitle>
          <CardDescription>
            {portfolios.length} {portfolios.length === 1 ? 'portfolio' : 'portfolios'} total
          </CardDescription>
        </CardHeader>
        <CardContent>
          {portfolios.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Holdings</TableHead>
                  <TableHead className="text-right">Value</TableHead>
                  <TableHead className="text-right">Gain/Loss</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {portfolios.map((portfolio) => {
                  const Icon = portfolioTypeIcons[portfolio.type];
                  return (
                    <TableRow key={portfolio.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center">
                          <Icon className="mr-2 h-4 w-4 text-muted-foreground" />
                          {portfolio.name}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={portfolioTypeBadge[portfolio.type]}>
                          {portfolio.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">{portfolio._count.positions}</TableCell>
                      <TableCell className="text-right">{formatCurrency(portfolio.totalValue)}</TableCell>
                      <TableCell className={cn('text-right', portfolio.gain >= 0 ? 'text-success' : 'text-destructive')}>
                        {formatCurrency(portfolio.gain)}
                        <span className="text-xs ml-1">
                          ({portfolio.gainPercentage >= 0 ? '+' : ''}{portfolio.gainPercentage.toFixed(1)}%)
                        </span>
                      </TableCell>
                      <TableCell>
                        <Link href={`/dashboard/portfolios/${portfolio.id}`}>
                          <Button variant="ghost" size="sm">
                            View
                          </Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12">
              <Building2 className="mx-auto h-12 w-12 text-muted-foreground" />
              <h3 className="mt-4 text-lg font-semibold">No portfolios yet</h3>
              <p className="mt-2 text-muted-foreground">
                Create your first portfolio to start tracking your investments.
              </p>
              {canCreate && (
                <Link href="/dashboard/portfolios/new">
                  <Button className="mt-4">
                    <Plus className="mr-2 h-4 w-4" />
                    Add Portfolio
                  </Button>
                </Link>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
