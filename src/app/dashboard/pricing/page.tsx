import { getServerSession } from 'next-auth';
import { authOptions, getUserEntities } from '@/lib/auth';
import Link from 'next/link';
import prisma from '@/lib/prisma';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Plus, DollarSign } from 'lucide-react';

async function getAssetsWithLatestPrices(userId: string) {
  const entities = await getUserEntities(userId);
  const entityIds = entities.map((e) => e.id);

  const assets = await prisma.asset.findMany({
    where: { entityId: { in: entityIds } },
    include: {
      entity: true,
      priceHistory: {
        orderBy: { date: 'desc' },
        take: 1,
      },
      _count: {
        select: { priceHistory: true },
      },
    },
    orderBy: [{ entity: { name: 'asc' } }, { name: 'asc' }],
  });

  return assets;
}

export default async function PricingPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;

  const assets = await getAssetsWithLatestPrices(session.user.id);
  const canCreate = session.user.role !== 'VIEWER';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Pricing</h2>
          <p className="text-muted-foreground">
            Manage manual price entries for your assets
          </p>
        </div>
        {canCreate && (
          <Link href="/dashboard/pricing/new">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Price
            </Button>
          </Link>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Asset Prices</CardTitle>
          <CardDescription>
            Latest prices and history for all assets
          </CardDescription>
        </CardHeader>
        <CardContent>
          {assets.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Asset</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Latest Price</TableHead>
                  <TableHead>As Of</TableHead>
                  <TableHead className="text-right">History</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assets.map((asset) => {
                  const latestPrice = asset.priceHistory[0];
                  return (
                    <TableRow key={asset.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{asset.name}</p>
                          {asset.code && (
                            <p className="text-xs text-muted-foreground">{asset.code}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{asset.entity.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{asset.type}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {latestPrice
                          ? formatCurrency(Number(latestPrice.price), asset.currency)
                          : '-'}
                      </TableCell>
                      <TableCell>
                        {latestPrice ? formatDate(latestPrice.date) : 'No price'}
                      </TableCell>
                      <TableCell className="text-right">
                        {asset._count.priceHistory} entries
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Link href={`/dashboard/assets/${asset.id}`}>
                            <Button variant="ghost" size="sm">
                              View
                            </Button>
                          </Link>
                          {canCreate && (
                            <Link href={`/dashboard/pricing/new?assetId=${asset.id}`}>
                              <Button variant="outline" size="sm">
                                <Plus className="h-4 w-4" />
                              </Button>
                            </Link>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12">
              <DollarSign className="mx-auto h-12 w-12 text-muted-foreground" />
              <h3 className="mt-4 text-lg font-semibold">No assets yet</h3>
              <p className="mt-2 text-muted-foreground">
                Create assets to start tracking prices.
              </p>
              <Link href="/dashboard/assets/new">
                <Button className="mt-4">
                  <Plus className="mr-2 h-4 w-4" />
                  Add Asset
                </Button>
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
