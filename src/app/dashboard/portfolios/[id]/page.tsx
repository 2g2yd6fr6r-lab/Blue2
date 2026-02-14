import { getServerSession } from 'next-auth';
import { authOptions, checkEntityAccess } from '@/lib/auth';
import { redirect, notFound } from 'next/navigation';
import prisma from '@/lib/prisma';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Edit, ArrowLeft, Plus, Wallet } from 'lucide-react';
import { TagEditor } from '@/components/tags/tag-editor';

async function getPortfolioDetails(portfolioId: string) {
  const portfolio = await prisma.entity.findUnique({
    where: { id: portfolioId },
    include: {
      assets: {
        include: {
          priceHistory: {
            orderBy: { date: 'desc' },
            take: 1,
          },
          tags: {
            include: { tag: true },
          },
          positions: {
            where: { entityId: portfolioId },
          },
        },
        orderBy: { name: 'asc' },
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
      transactions: {
        include: { asset: true },
        orderBy: { date: 'desc' },
        take: 20,
      },
      childRelationships: {
        include: { childEntity: true },
      },
      parentRelationships: {
        include: { parentEntity: true },
      },
    },
  });

  return portfolio;
}

const assetTypeBadge: Record<string, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  EQUITY: 'default',
  BOND: 'secondary',
  PROPERTY: 'outline',
  CASH: 'secondary',
  LOAN: 'outline',
  PRIVATE_EQUITY: 'default',
  OTHER: 'outline',
};

export default async function PortfolioDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect('/login');

  const { id } = await params;

  const hasAccess = await checkEntityAccess(session.user.id, id);
  if (!hasAccess) redirect('/dashboard/portfolios');

  const portfolio = await getPortfolioDetails(id);
  if (!portfolio) notFound();

  const canEdit = session.user.role !== 'VIEWER';

  // Calculate totals from positions
  let totalValue = 0;
  let totalCost = 0;

  const positionsWithValues = portfolio.positions.map((position) => {
    const quantity = Number(position.quantity);
    const avgCost = Number(position.averageCost);
    const latestPrice = position.asset.priceHistory[0]?.price
      ? Number(position.asset.priceHistory[0].price)
      : avgCost;

    const value = quantity * latestPrice;
    const cost = quantity * avgCost;
    const gain = value - cost;

    totalValue += value;
    totalCost += cost;

    return {
      ...position,
      quantity,
      avgCost,
      latestPrice,
      value,
      cost,
      gain,
    };
  });

  // Process assets with their position data
  const assetsWithData = portfolio.assets.map((asset) => {
    const position = asset.positions[0];
    const latestPrice = asset.priceHistory[0]?.price
      ? Number(asset.priceHistory[0].price)
      : 0;
    const quantity = position ? Number(position.quantity) : 0;
    const avgCost = position ? Number(position.averageCost) : 0;
    const value = quantity * latestPrice;
    const cost = quantity * avgCost;

    return {
      ...asset,
      latestPrice,
      quantity,
      avgCost,
      value,
      cost,
      gain: value - cost,
      tags: asset.tags.map((at) => at.tag),
    };
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Link href="/dashboard/portfolios">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-3xl font-bold tracking-tight">{portfolio.name}</h2>
              <Badge>{portfolio.type}</Badge>
            </div>
            <p className="text-muted-foreground">
              {portfolio.abn && `ABN: ${portfolio.abn}`}
              {portfolio.abn && portfolio.tfn && ' | '}
              {portfolio.tfn && `TFN: ${portfolio.tfn}`}
            </p>
          </div>
        </div>
        {canEdit && (
          <Link href={`/dashboard/portfolios/${id}/edit`}>
            <Button variant="outline">
              <Edit className="mr-2 h-4 w-4" />
              Edit
            </Button>
          </Link>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Portfolio Value</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(totalValue)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Cost Basis</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(totalCost)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Unrealized Gain/Loss</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${totalValue - totalCost >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {formatCurrency(totalValue - totalCost)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Assets</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{portfolio.assets.length}</div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="assets">
        <TabsList>
          <TabsTrigger value="assets">Assets ({portfolio.assets.length})</TabsTrigger>
          <TabsTrigger value="holdings">Holdings ({positionsWithValues.length})</TabsTrigger>
          <TabsTrigger value="transactions">Transactions</TabsTrigger>
          <TabsTrigger value="relationships">Relationships</TabsTrigger>
        </TabsList>

        <TabsContent value="assets" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Assets</CardTitle>
                <CardDescription>All assets in this portfolio</CardDescription>
              </div>
              {canEdit && (
                <Link href={`/dashboard/assets/new?entityId=${id}`}>
                  <Button size="sm">
                    <Plus className="mr-2 h-4 w-4" />
                    Add Asset
                  </Button>
                </Link>
              )}
            </CardHeader>
            <CardContent>
              {assetsWithData.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Asset</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Tags</TableHead>
                      <TableHead className="text-right">Price</TableHead>
                      <TableHead className="text-right">Quantity</TableHead>
                      <TableHead className="text-right">Value</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {assetsWithData.map((asset) => (
                      <TableRow key={asset.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{asset.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {asset.code || asset.currency}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={assetTypeBadge[asset.type]}>
                            {asset.type.replace('_', ' ')}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <TagEditor
                            assetId={asset.id}
                            initialTags={asset.tags}
                            canEdit={canEdit}
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          {asset.latestPrice > 0
                            ? formatCurrency(asset.latestPrice, asset.currency)
                            : '-'}
                        </TableCell>
                        <TableCell className="text-right">
                          {asset.quantity > 0 ? asset.quantity.toLocaleString() : '-'}
                        </TableCell>
                        <TableCell className="text-right">
                          {asset.value > 0 ? formatCurrency(asset.value, asset.currency) : '-'}
                        </TableCell>
                        <TableCell>
                          <Link href={`/dashboard/assets/${asset.id}`}>
                            <Button variant="ghost" size="sm">
                              View
                            </Button>
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-12">
                  <Wallet className="mx-auto h-12 w-12 text-muted-foreground" />
                  <h3 className="mt-4 text-lg font-semibold">No assets yet</h3>
                  <p className="mt-2 text-muted-foreground">
                    Add your first asset to this portfolio.
                  </p>
                  {canEdit && (
                    <Link href={`/dashboard/assets/new?entityId=${id}`}>
                      <Button className="mt-4">
                        <Plus className="mr-2 h-4 w-4" />
                        Add Asset
                      </Button>
                    </Link>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="holdings" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Holdings</CardTitle>
                <CardDescription>Current positions in this portfolio</CardDescription>
              </div>
              {canEdit && (
                <Link href={`/dashboard/portfolios/${id}/holdings/new`}>
                  <Button size="sm">
                    <Plus className="mr-2 h-4 w-4" />
                    Add Holding
                  </Button>
                </Link>
              )}
            </CardHeader>
            <CardContent>
              {positionsWithValues.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Asset</TableHead>
                      <TableHead className="text-right">Quantity</TableHead>
                      <TableHead className="text-right">Avg Cost</TableHead>
                      <TableHead className="text-right">Current Price</TableHead>
                      <TableHead className="text-right">Value</TableHead>
                      <TableHead className="text-right">Gain/Loss</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {positionsWithValues.map((position) => (
                      <TableRow key={position.id} className="cursor-pointer hover:bg-muted/50">
                        <TableCell>
                          <Link href={`/dashboard/portfolios/${id}/holdings/${position.assetId}`} className="block">
                            <div>
                              <p className="font-medium">{position.asset.name}</p>
                              <p className="text-sm text-muted-foreground">
                                {position.asset.code || position.asset.type}
                              </p>
                            </div>
                          </Link>
                        </TableCell>
                        <TableCell className="text-right">{position.quantity.toLocaleString()}</TableCell>
                        <TableCell className="text-right">{formatCurrency(position.avgCost)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(position.latestPrice)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(position.value)}</TableCell>
                        <TableCell className={`text-right ${position.gain >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {formatCurrency(position.gain)}
                        </TableCell>
                        <TableCell>
                          <Link href={`/dashboard/portfolios/${id}/holdings/${position.assetId}`}>
                            <Button variant="ghost" size="sm">
                              View
                            </Button>
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-12">
                  <Wallet className="mx-auto h-12 w-12 text-muted-foreground" />
                  <h3 className="mt-4 text-lg font-semibold">No holdings yet</h3>
                  <p className="mt-2 text-muted-foreground">
                    Add your first holding to start tracking investments.
                  </p>
                  {canEdit && (
                    <Link href={`/dashboard/portfolios/${id}/holdings/new`}>
                      <Button className="mt-4">
                        <Plus className="mr-2 h-4 w-4" />
                        Add Holding
                      </Button>
                    </Link>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transactions" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent Transactions</CardTitle>
              <CardDescription>Last 20 transactions</CardDescription>
            </CardHeader>
            <CardContent>
              {portfolio.transactions.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Asset</TableHead>
                      <TableHead className="text-right">Quantity</TableHead>
                      <TableHead className="text-right">Price</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {portfolio.transactions.map((tx) => (
                      <TableRow key={tx.id}>
                        <TableCell>{formatDate(tx.date)}</TableCell>
                        <TableCell>
                          <Badge variant={tx.type === 'BUY' ? 'default' : tx.type === 'SELL' ? 'destructive' : 'secondary'}>
                            {tx.type}
                          </Badge>
                        </TableCell>
                        <TableCell>{tx.asset.name}</TableCell>
                        <TableCell className="text-right">{Number(tx.quantity).toLocaleString()}</TableCell>
                        <TableCell className="text-right">{formatCurrency(Number(tx.price))}</TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(Number(tx.quantity) * Number(tx.price))}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-muted-foreground text-center py-8">
                  No transactions yet.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="relationships" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Portfolio Relationships</CardTitle>
              <CardDescription>Connections to other portfolios</CardDescription>
            </CardHeader>
            <CardContent>
              {portfolio.childRelationships.length > 0 || portfolio.parentRelationships.length > 0 ? (
                <div className="space-y-4">
                  {portfolio.childRelationships.length > 0 && (
                    <div>
                      <h4 className="font-medium mb-2">Related Portfolios (this portfolio owns/controls)</h4>
                      <Table>
                        <TableBody>
                          {portfolio.childRelationships.map((rel) => (
                            <TableRow key={rel.id}>
                              <TableCell>{rel.childEntity.name}</TableCell>
                              <TableCell>
                                <Badge variant="outline">{rel.relationshipType}</Badge>
                              </TableCell>
                              <TableCell>
                                {rel.ownershipPercentage && `${rel.ownershipPercentage}%`}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                  {portfolio.parentRelationships.length > 0 && (
                    <div>
                      <h4 className="font-medium mb-2">Parent Portfolios (owns/controls this portfolio)</h4>
                      <Table>
                        <TableBody>
                          {portfolio.parentRelationships.map((rel) => (
                            <TableRow key={rel.id}>
                              <TableCell>{rel.parentEntity.name}</TableCell>
                              <TableCell>
                                <Badge variant="outline">{rel.relationshipType}</Badge>
                              </TableCell>
                              <TableCell>
                                {rel.ownershipPercentage && `${rel.ownershipPercentage}%`}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-muted-foreground text-center py-8">
                  No relationships defined.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
