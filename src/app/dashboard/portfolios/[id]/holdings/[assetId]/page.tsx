import { getServerSession } from 'next-auth';
import { authOptions, checkEntityAccess, checkEntityWriteAccess } from '@/lib/auth';
import { redirect, notFound } from 'next/navigation';
import prisma from '@/lib/prisma';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ArrowLeft, Edit } from 'lucide-react';
import { formatCurrency, formatDate, qualifiesForCGTDiscount } from '@/lib/utils';
import { HoldingSummaryCard } from '@/components/holdings/holding-summary-card';
import { HoldingTransactionsTable } from '@/components/holdings/holding-transactions-table';
import { QuickTransactionForm } from '@/components/forms/quick-transaction-form';
import { TagEditor } from '@/components/tags/tag-editor';

async function getHoldingDetails(portfolioId: string, assetId: string) {
  const asset = await prisma.asset.findUnique({
    where: { id: assetId },
    include: {
      priceHistory: {
        orderBy: { date: 'desc' },
        take: 1,
      },
      tags: {
        include: { tag: true },
      },
    },
  });

  if (!asset) return null;

  const position = await prisma.position.findUnique({
    where: {
      entityId_assetId: {
        entityId: portfolioId,
        assetId,
      },
    },
    include: {
      parcels: {
        include: {
          adjustments: {
            orderBy: { date: 'desc' },
          },
        },
        orderBy: { acquiredDate: 'asc' },
      },
    },
  });

  const transactions = await prisma.transaction.findMany({
    where: {
      entityId: portfolioId,
      assetId,
    },
    include: {
      cgtEvent: true,
      parcel: true,
    },
    orderBy: { date: 'desc' },
  });

  const portfolio = await prisma.entity.findUnique({
    where: { id: portfolioId },
    select: { name: true },
  });

  return { asset, position, transactions, portfolio };
}

export default async function HoldingDetailPage({
  params,
}: {
  params: Promise<{ id: string; assetId: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect('/login');

  const { id: portfolioId, assetId } = await params;

  const hasAccess = await checkEntityAccess(session.user.id, portfolioId);
  if (!hasAccess) redirect('/dashboard/portfolios');

  const data = await getHoldingDetails(portfolioId, assetId);
  if (!data || !data.asset) notFound();

  const { asset, position, transactions, portfolio } = data;
  const canEdit = await checkEntityWriteAccess(session.user.id, portfolioId);

  // Calculate summary metrics
  const quantity = position ? Number(position.quantity) : 0;
  const avgCost = position ? Number(position.averageCost) : 0;
  const latestPrice = asset.priceHistory[0]?.price
    ? Number(asset.priceHistory[0].price)
    : avgCost;
  const marketValue = quantity * latestPrice;
  const costBasis = quantity * avgCost;
  const unrealizedGain = marketValue - costBasis;
  const unrealizedGainPercent = costBasis > 0 ? (unrealizedGain / costBasis) * 100 : 0;

  // Process CGT parcels
  const activeParcels = position?.parcels.filter((p) => Number(p.remainingQuantity) > 0) || [];
  const today = new Date();

  const cgtParcels = activeParcels.map((parcel) => {
    const costPerUnit = Number(parcel.costBase) / Number(parcel.quantity);
    const remaining = Number(parcel.remainingQuantity);
    const totalCostBase = costPerUnit * remaining;

    // Calculate adjusted cost base
    const adjustments = parcel.adjustments.reduce(
      (sum, adj) => sum + Number(adj.amount),
      0
    );
    const adjustedCostBase = totalCostBase + adjustments;
    const discountEligible = qualifiesForCGTDiscount(parcel.acquiredDate, today);

    return {
      id: parcel.id,
      acquiredDate: parcel.acquiredDate,
      originalQuantity: Number(parcel.quantity),
      remainingQuantity: remaining,
      originalCostBase: Number(parcel.costBase),
      costPerUnit,
      adjustedCostBase,
      discountEligible,
      adjustments: parcel.adjustments,
    };
  });

  const tags = asset.tags.map((at) => at.tag);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Link href={`/dashboard/portfolios/${portfolioId}`}>
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-3xl font-bold tracking-tight">{asset.name}</h2>
              {asset.code && (
                <Badge variant="outline" className="text-lg">
                  {asset.code}
                </Badge>
              )}
            </div>
            <p className="text-muted-foreground">
              {portfolio?.name} &bull; {asset.type.replace('_', ' ')} &bull; {asset.currency}
            </p>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          {canEdit && (
            <QuickTransactionForm
              portfolioId={portfolioId}
              assetId={assetId}
              assetName={asset.name}
              currency={asset.currency}
              canEdit={canEdit}
            />
          )}
          {canEdit && (
            <Link href={`/dashboard/assets/${assetId}`}>
              <Button variant="outline">
                <Edit className="mr-2 h-4 w-4" />
                Edit Asset
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Summary Card */}
      {position && (
        <HoldingSummaryCard
          quantity={quantity}
          avgCost={avgCost}
          latestPrice={latestPrice}
          marketValue={marketValue}
          costBasis={costBasis}
          unrealizedGain={unrealizedGain}
          unrealizedGainPercent={unrealizedGainPercent}
          currency={asset.currency}
        />
      )}

      {!position && (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            No current position. Add a BUY transaction to create a position.
          </CardContent>
        </Card>
      )}

      {/* Tabs */}
      <Tabs defaultValue="transactions">
        <TabsList>
          <TabsTrigger value="transactions">
            Trades & Income ({transactions.length})
          </TabsTrigger>
          <TabsTrigger value="parcels">
            CGT Parcels ({cgtParcels.length})
          </TabsTrigger>
          <TabsTrigger value="tags">Tags ({tags.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="transactions" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Transaction History</CardTitle>
                <CardDescription>All trades and income for this holding</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <HoldingTransactionsTable
                transactions={transactions}
                currency={asset.currency}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="parcels" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>CGT Parcels</CardTitle>
              <CardDescription>
                Individual purchase lots for capital gains tax tracking
              </CardDescription>
            </CardHeader>
            <CardContent>
              {cgtParcels.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Acquired</TableHead>
                      <TableHead className="text-right">Remaining</TableHead>
                      <TableHead className="text-right">Cost per Unit</TableHead>
                      <TableHead className="text-right">Cost Base</TableHead>
                      <TableHead>CGT Discount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {cgtParcels.map((parcel) => (
                      <TableRow key={parcel.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{formatDate(parcel.acquiredDate)}</p>
                            <p className="text-xs text-muted-foreground">
                              Originally {parcel.originalQuantity.toLocaleString()} units
                            </p>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          {parcel.remainingQuantity.toLocaleString()}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(parcel.costPerUnit, asset.currency)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div>
                            <p>{formatCurrency(parcel.adjustedCostBase, asset.currency)}</p>
                            {parcel.adjustments.length > 0 && (
                              <p className="text-xs text-muted-foreground">
                                (adjusted from {formatCurrency(parcel.originalCostBase, asset.currency)})
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {parcel.discountEligible ? (
                            <Badge variant="secondary" className="bg-green-100 text-green-800">
                              Eligible (50%)
                            </Badge>
                          ) : (
                            <Badge variant="outline">Not yet</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-muted-foreground text-center py-8">
                  No active parcels. Purchase units to create CGT parcels.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tags" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Asset Tags</CardTitle>
              <CardDescription>Categorize this asset for filtering and reporting</CardDescription>
            </CardHeader>
            <CardContent>
              <TagEditor assetId={assetId} initialTags={tags} canEdit={canEdit} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
