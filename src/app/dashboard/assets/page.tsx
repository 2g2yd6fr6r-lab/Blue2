import { getServerSession } from 'next-auth';
import { authOptions, getUserEntities } from '@/lib/auth';
import Link from 'next/link';
import prisma from '@/lib/prisma';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatCurrency } from '@/lib/utils';
import { Plus, Wallet } from 'lucide-react';

const assetTypeBadge: Record<string, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  EQUITY: 'default',
  BOND: 'secondary',
  PROPERTY: 'outline',
  CASH: 'secondary',
  LOAN: 'outline',
  PRIVATE_EQUITY: 'default',
  OTHER: 'outline',
};

async function getAssetsWithPrices(userId: string) {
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
      positions: true,
    },
    orderBy: [{ entity: { name: 'asc' } }, { name: 'asc' }],
  });

  return assets;
}

export default async function AssetsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;

  const assets = await getAssetsWithPrices(session.user.id);
  const canCreate = session.user.role !== 'VIEWER';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Assets</h2>
          <p className="text-muted-foreground">
            Manage your investment assets across all portfolios
          </p>
        </div>
        {canCreate && (
          <Link href="/dashboard/assets/new">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Asset
            </Button>
          </Link>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Assets</CardTitle>
          <CardDescription>
            {assets.length} {assets.length === 1 ? 'asset' : 'assets'} total
          </CardDescription>
        </CardHeader>
        <CardContent>
          {assets.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Portfolio</TableHead>
                  <TableHead className="text-right">Latest Price</TableHead>
                  <TableHead className="text-right">Currency</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assets.map((asset) => {
                  const latestPrice = asset.priceHistory[0]?.price;
                  return (
                    <TableRow key={asset.id}>
                      <TableCell className="font-medium">{asset.name}</TableCell>
                      <TableCell>{asset.code || '-'}</TableCell>
                      <TableCell>
                        <Badge variant={assetTypeBadge[asset.type]}>
                          {asset.type.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell>{asset.entity.name}</TableCell>
                      <TableCell className="text-right">
                        {latestPrice ? formatCurrency(Number(latestPrice), asset.currency) : '-'}
                      </TableCell>
                      <TableCell className="text-right">{asset.currency}</TableCell>
                      <TableCell>
                        <Link href={`/dashboard/assets/${asset.id}`}>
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
              <Wallet className="mx-auto h-12 w-12 text-muted-foreground" />
              <h3 className="mt-4 text-lg font-semibold">No assets yet</h3>
              <p className="mt-2 text-muted-foreground">
                Create your first asset to start tracking investments.
              </p>
              {canCreate && (
                <Link href="/dashboard/assets/new">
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
    </div>
  );
}
