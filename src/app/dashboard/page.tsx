import { getServerSession } from 'next-auth';
import { authOptions, getUserEntities } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn, formatCurrency, formatPercentage } from '@/lib/utils';
import { Decimal } from '@prisma/client/runtime/library';
import { DashboardCharts } from '@/components/charts/dashboard-charts';

async function getPortfolioSummary(userId: string) {
  const entities = await getUserEntities(userId);
  const entityIds = entities.map((e) => e.id);

  // Get all positions with latest prices
  const positions = await prisma.position.findMany({
    where: { entityId: { in: entityIds } },
    include: {
      asset: {
        include: {
          priceHistory: {
            orderBy: { date: 'desc' },
            take: 1,
          },
        },
      },
      entity: true,
    },
  });

  // Calculate totals
  let totalValue = 0;
  let totalCost = 0;

  const entitySummaries: Record<string, { name: string; type: string; value: number; cost: number; count: number }> = {};
  const assetAllocation: Record<string, number> = {};

  for (const position of positions) {
    const quantity = Number(position.quantity);
    const avgCost = Number(position.averageCost);
    const latestPrice = position.asset.priceHistory[0]?.price
      ? Number(position.asset.priceHistory[0].price)
      : avgCost;

    const positionValue = quantity * latestPrice;
    const positionCost = quantity * avgCost;

    totalValue += positionValue;
    totalCost += positionCost;

    // Entity breakdown
    if (!entitySummaries[position.entityId]) {
      entitySummaries[position.entityId] = {
        name: position.entity.name,
        type: position.entity.type,
        value: 0,
        cost: 0,
        count: 0,
      };
    }
    entitySummaries[position.entityId].value += positionValue;
    entitySummaries[position.entityId].cost += positionCost;
    entitySummaries[position.entityId].count += 1;

    // Asset allocation
    const assetType = position.asset.type;
    assetAllocation[assetType] = (assetAllocation[assetType] || 0) + positionValue;
  }

  // Get recent transactions
  const recentTransactions = await prisma.transaction.findMany({
    where: { entityId: { in: entityIds } },
    include: { asset: true, entity: true },
    orderBy: { date: 'desc' },
    take: 10,
  });

  return {
    totalValue,
    totalCost,
    totalGain: totalValue - totalCost,
    gainPercentage: totalCost > 0 ? ((totalValue - totalCost) / totalCost) * 100 : 0,
    entityBreakdown: Object.values(entitySummaries),
    assetAllocation: Object.entries(assetAllocation).map(([type, value]) => ({
      type,
      value,
      percentage: totalValue > 0 ? (value / totalValue) * 100 : 0,
    })),
    recentTransactions: recentTransactions.map((t) => ({
      ...t,
      quantity: Number(t.quantity),
      price: Number(t.price),
      fees: Number(t.fees),
    })),
    entityCount: entities.length,
    positionCount: positions.length,
  };
}

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;

  const summary = await getPortfolioSummary(session.user.id);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Dashboard</h2>
        <p className="text-muted-foreground">
          Overview of your investments across all portfolios
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Portfolio Value</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(summary.totalValue)}</div>
            <p className="text-xs text-muted-foreground">
              Cost basis: {formatCurrency(summary.totalCost)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Gain/Loss</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={cn('text-2xl font-bold', summary.totalGain >= 0 ? 'text-success' : 'text-destructive')}>
              {formatCurrency(summary.totalGain)}
            </div>
            <p className={cn('text-xs', summary.gainPercentage >= 0 ? 'text-success' : 'text-destructive')}>
              {formatPercentage(summary.gainPercentage)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Portfolios</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.entityCount}</div>
            <p className="text-xs text-muted-foreground">
              Trusts, companies, personal
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Positions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.positionCount}</div>
            <p className="text-xs text-muted-foreground">
              Active holdings
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <DashboardCharts
        entityBreakdown={summary.entityBreakdown}
        assetAllocation={summary.assetAllocation}
      />

      {/* Portfolio Breakdown Table */}
      <Card>
        <CardHeader>
          <CardTitle>Portfolio Breakdown</CardTitle>
          <CardDescription>Value by portfolio</CardDescription>
        </CardHeader>
        <CardContent>
          {summary.entityBreakdown.length > 0 ? (
            <div className="space-y-4">
              {summary.entityBreakdown.map((entity) => (
                <div key={entity.name} className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{entity.name}</p>
                    <p className="text-sm text-muted-foreground">{entity.type} - {entity.count} positions</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">{formatCurrency(entity.value)}</p>
                    <p className={cn('text-sm', entity.value - entity.cost >= 0 ? 'text-success' : 'text-destructive')}>
                      {formatCurrency(entity.value - entity.cost)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-center py-8">
              No portfolios yet. Create a portfolio to get started.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Recent Transactions */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Transactions</CardTitle>
          <CardDescription>Latest activity across all portfolios</CardDescription>
        </CardHeader>
        <CardContent>
          {summary.recentTransactions.length > 0 ? (
            <div className="space-y-4">
              {summary.recentTransactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{tx.asset.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {tx.type} - {tx.entity.name} - {new Date(tx.date).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">{tx.quantity} @ {formatCurrency(tx.price)}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatCurrency(tx.quantity * tx.price)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-center py-8">
              No transactions yet.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
