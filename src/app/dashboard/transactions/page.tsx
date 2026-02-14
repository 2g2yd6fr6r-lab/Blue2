import { getServerSession } from 'next-auth';
import { authOptions, getUserEntities } from '@/lib/auth';
import Link from 'next/link';
import prisma from '@/lib/prisma';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Plus, ArrowLeftRight } from 'lucide-react';

const transactionTypeBadge: Record<string, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  BUY: 'default',
  SELL: 'destructive',
  DIVIDEND: 'secondary',
  INTEREST: 'secondary',
  TRANSFER: 'outline',
  EXPENSE: 'destructive',
  CAPITAL_RETURN: 'outline',
};

async function getTransactions(userId: string) {
  const entities = await getUserEntities(userId);
  const entityIds = entities.map((e) => e.id);

  const transactions = await prisma.transaction.findMany({
    where: { entityId: { in: entityIds } },
    include: {
      entity: true,
      asset: true,
      cgtEvent: true,
    },
    orderBy: { date: 'desc' },
    take: 100,
  });

  return transactions;
}

export default async function TransactionsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;

  const transactions = await getTransactions(session.user.id);
  const canCreate = session.user.role !== 'VIEWER';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Transactions</h2>
          <p className="text-muted-foreground">
            View and manage all transactions across your entities
          </p>
        </div>
        {canCreate && (
          <Link href="/dashboard/transactions/new">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Transaction
            </Button>
          </Link>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Transactions</CardTitle>
          <CardDescription>
            Showing {transactions.length} most recent transactions
          </CardDescription>
        </CardHeader>
        <CardContent>
          {transactions.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>Asset</TableHead>
                  <TableHead className="text-right">Quantity</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>CGT</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.map((tx) => {
                  const total = Number(tx.quantity) * Number(tx.price);
                  return (
                    <TableRow key={tx.id}>
                      <TableCell>{formatDate(tx.date)}</TableCell>
                      <TableCell>
                        <Badge variant={transactionTypeBadge[tx.type]}>
                          {tx.type}
                        </Badge>
                      </TableCell>
                      <TableCell>{tx.entity.name}</TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium">{tx.asset.name}</p>
                          {tx.asset.code && (
                            <p className="text-xs text-muted-foreground">{tx.asset.code}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {Number(tx.quantity).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(Number(tx.price))}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(total)}
                      </TableCell>
                      <TableCell>
                        {tx.cgtEvent && (
                          <Badge
                            variant={Number(tx.cgtEvent.capitalGain) >= 0 ? 'default' : 'destructive'}
                          >
                            {Number(tx.cgtEvent.capitalGain) >= 0 ? 'Gain' : 'Loss'}:{' '}
                            {formatCurrency(Math.abs(Number(tx.cgtEvent.capitalGain)))}
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12">
              <ArrowLeftRight className="mx-auto h-12 w-12 text-muted-foreground" />
              <h3 className="mt-4 text-lg font-semibold">No transactions yet</h3>
              <p className="mt-2 text-muted-foreground">
                Record your first transaction to start tracking.
              </p>
              {canCreate && (
                <Link href="/dashboard/transactions/new">
                  <Button className="mt-4">
                    <Plus className="mr-2 h-4 w-4" />
                    Add Transaction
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
