import { getServerSession } from 'next-auth';
import { authOptions, checkEntityAccess } from '@/lib/auth';
import { redirect, notFound } from 'next/navigation';
import prisma from '@/lib/prisma';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Edit, ArrowLeft } from 'lucide-react';
import { AssetPerformanceSummary } from '@/components/assets/asset-performance-summary';
import { AssetSummarySidebar } from '@/components/assets/asset-summary-sidebar';
import { AssetTradesContent } from '@/components/assets/asset-trades-content';
import {
  calculateTotalReturn,
  calculateCapitalGain,
  calculateDividendReturn,
  calculateAverageCost,
  getFirstPurchaseDate,
} from '@/lib/asset-calculations';

async function getAssetDetails(assetId: string) {
  const asset = await prisma.asset.findUnique({
    where: { id: assetId },
    include: {
      entity: true,
      priceHistory: {
        orderBy: { date: 'desc' },
        take: 50,
      },
      positions: {
        include: {
          entity: true,
          parcels: {
            orderBy: { acquiredDate: 'asc' },
          },
        },
      },
      transactions: {
        include: { entity: true },
        orderBy: { date: 'desc' },
      },
      interEntityLoan: {
        include: {
          lenderEntity: true,
          borrowerEntity: true,
        },
      },
    },
  });

  return asset;
}

export default async function AssetDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect('/login');

  const { id } = await params;

  const asset = await getAssetDetails(id);
  if (!asset) notFound();

  const hasAccess = await checkEntityAccess(session.user.id, asset.entityId);
  if (!hasAccess) redirect('/dashboard/assets');

  const canEdit = session.user.role !== 'VIEWER';
  const latestPrice = asset.priceHistory[0];

  // Aggregate parcels from all positions
  const allParcels = asset.positions.flatMap((pos) =>
    pos.parcels.map((parcel) => ({
      id: parcel.id,
      acquiredDate: parcel.acquiredDate,
      quantity: Number(parcel.quantity),
      costBase: Number(parcel.costBase),
      remainingQuantity: Number(parcel.remainingQuantity),
    }))
  );

  // Filter to only parcels with remaining quantity
  const activeParcels = allParcels.filter((p) => p.remainingQuantity > 0);

  // Calculate totals
  const totalQuantity = activeParcels.reduce((sum, p) => sum + p.remainingQuantity, 0);
  const totalCost = activeParcels.reduce((sum, p) => {
    const costPerUnit = p.quantity > 0 ? p.costBase / p.quantity : 0;
    return sum + p.remainingQuantity * costPerUnit;
  }, 0);
  const currentPrice = latestPrice ? Number(latestPrice.price) : 0;
  const marketValue = totalQuantity * currentPrice;
  const avgCost = calculateAverageCost(activeParcels.map(p => ({
    quantity: p.remainingQuantity,
    costBase: p.remainingQuantity * (p.quantity > 0 ? p.costBase / p.quantity : 0),
  })));

  // Get first purchase date
  const firstPurchaseDate = getFirstPurchaseDate(allParcels);

  // Separate trades and dividends
  const trades = asset.transactions
    .filter((tx) => tx.type === 'BUY' || tx.type === 'SELL')
    .map((tx) => ({
      id: tx.id,
      date: tx.date,
      type: tx.type as 'BUY' | 'SELL',
      quantity: Number(tx.quantity),
      price: Number(tx.price),
      fees: Number(tx.fees || 0),
      entityName: tx.entity.name,
      notes: tx.notes,
    }));

  const dividendTransactions = asset.transactions
    .filter((tx) => tx.type === 'DIVIDEND')
    .map((tx) => ({
      id: tx.id,
      date: tx.date,
      quantity: Number(tx.quantity),
      pricePerShare: Number(tx.price),
      totalAmount: Number(tx.quantity) * Number(tx.price),
      entityName: tx.entity.name,
      notes: tx.notes,
    }));

  // Asset object for passing to components
  const assetForComponents = {
    id: asset.id,
    name: asset.name,
    code: asset.code,
    currency: asset.currency,
  };

  // Calculate dividend totals
  const totalDividends = dividendTransactions.reduce(
    (sum, d) => sum + d.totalAmount,
    0
  );

  // Calculate performance metrics
  const totalReturn = calculateTotalReturn(
    firstPurchaseDate,
    totalCost,
    marketValue,
    totalDividends
  );
  const capitalGain = calculateCapitalGain(firstPurchaseDate, totalCost, marketValue);
  const dividendReturn = calculateDividendReturn(
    dividendTransactions.map((d) => ({ date: d.date, amount: d.totalAmount })),
    totalCost,
    firstPurchaseDate
  );

  const tradesCount = trades.length + dividendTransactions.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Link href="/dashboard/assets">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center space-x-2">
              {asset.code && (
                <span className="text-muted-foreground">{asset.code}</span>
              )}
              {asset.code && <span className="text-muted-foreground">|</span>}
              <Badge variant="outline">{asset.type.replace('_', ' ')}</Badge>
            </div>
            <h2 className="text-2xl font-bold tracking-tight">{asset.name}</h2>
          </div>
        </div>
        {canEdit && (
          <Link href={`/dashboard/assets/${id}/edit`}>
            <Button variant="outline">
              <Edit className="mr-2 h-4 w-4" />
              Edit holding
            </Button>
          </Link>
        )}
      </div>

      {/* Tabs */}
      <Tabs defaultValue="summary">
        <TabsList>
          <TabsTrigger value="summary">Summary</TabsTrigger>
          <TabsTrigger value="trades">
            Trades & income ({tradesCount})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main Content - 2/3 width */}
            <div className="lg:col-span-2 space-y-6">
              {/* Performance Summary */}
              <AssetPerformanceSummary
                totalReturn={{ percentPA: totalReturn.percentPA, amount: totalReturn.amount }}
                capitalGain={{ percentPA: capitalGain.percentPA, amount: capitalGain.amount }}
                dividends={{ percentPA: dividendReturn.percentPA, amount: dividendReturn.amount }}
                firstPurchaseDate={firstPurchaseDate}
                currency={asset.currency}
              />

              {/* Chart placeholder */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Price Chart</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-48 flex items-center justify-center bg-muted/50 rounded-lg">
                    <p className="text-muted-foreground">Chart coming soon</p>
                  </div>
                </CardContent>
              </Card>

              {/* Asset Classifications */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Asset Classifications</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Investment type</span>
                    <span className="font-medium">{asset.type.replace('_', ' ')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Currency</span>
                    <span className="font-medium">{asset.currency}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Portfolio</span>
                    <span className="font-medium">{asset.entity.name}</span>
                  </div>
                  {asset.code && (
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Symbol</span>
                      <span className="font-medium">{asset.code}</span>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Inter-entity loan details */}
              {asset.interEntityLoan && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Inter-Entity Loan Details</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-muted-foreground">Lender</p>
                        <p className="font-medium">{asset.interEntityLoan.lenderEntity.name}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Borrower</p>
                        <p className="font-medium">{asset.interEntityLoan.borrowerEntity.name}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Principal</p>
                        <p className="font-medium">
                          {formatCurrency(Number(asset.interEntityLoan.principalAmount))}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Interest Rate</p>
                        <p className="font-medium">
                          {(Number(asset.interEntityLoan.interestRate) * 100).toFixed(2)}%
                        </p>
                      </div>
                      {asset.interEntityLoan.maturityDate && (
                        <div>
                          <p className="text-sm text-muted-foreground">Maturity Date</p>
                          <p className="font-medium">
                            {formatDate(asset.interEntityLoan.maturityDate)}
                          </p>
                        </div>
                      )}
                      {asset.interEntityLoan.terms && (
                        <div className="col-span-2">
                          <p className="text-sm text-muted-foreground">Terms</p>
                          <p className="font-medium">{asset.interEntityLoan.terms}</p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Sidebar - 1/3 width */}
            <div>
              <AssetSummarySidebar
                currentPrice={currentPrice}
                quantity={totalQuantity}
                costBase={totalCost}
                avgCost={avgCost}
                marketValue={marketValue}
                currency={asset.currency}
                parcels={activeParcels}
              />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="trades" className="mt-6">
          <AssetTradesContent
            trades={trades}
            dividends={dividendTransactions}
            asset={assetForComponents}
            entityId={asset.entityId}
            currentQuantity={totalQuantity}
            canEdit={canEdit}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
