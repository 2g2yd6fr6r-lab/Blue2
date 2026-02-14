'use client';

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { formatCurrency, formatDate } from '@/lib/utils';
import { TransactionType, CGTEvent, Prisma } from '@prisma/client';

interface Transaction {
  id: string;
  type: TransactionType;
  date: Date | string;
  quantity: number | string | Prisma.Decimal;
  price: number | string | Prisma.Decimal;
  fees: number | string | Prisma.Decimal;
  notes?: string | null;
  cgtEvent?: CGTEvent | null;
}

interface HoldingTransactionsTableProps {
  transactions: Transaction[];
  currency?: string;
}

const typeBadgeVariant: Record<TransactionType, 'default' | 'destructive' | 'secondary' | 'outline'> = {
  BUY: 'default',
  SELL: 'destructive',
  DIVIDEND: 'secondary',
  INTEREST: 'secondary',
  EXPENSE: 'outline',
  CAPITAL_RETURN: 'outline',
  TRANSFER: 'outline',
};

export function HoldingTransactionsTable({ transactions, currency = 'AUD' }: HoldingTransactionsTableProps) {
  if (transactions.length === 0) {
    return (
      <p className="text-muted-foreground text-center py-8">
        No transactions recorded yet.
      </p>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Date</TableHead>
          <TableHead>Type</TableHead>
          <TableHead className="text-right">Quantity</TableHead>
          <TableHead className="text-right">Price</TableHead>
          <TableHead className="text-right">Fees</TableHead>
          <TableHead className="text-right">Total</TableHead>
          <TableHead>Notes</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {transactions.map((tx) => {
          const quantity = Number(tx.quantity);
          const price = Number(tx.price);
          const fees = Number(tx.fees);
          const total = quantity * price + (tx.type === 'BUY' ? fees : -fees);

          return (
            <TableRow key={tx.id}>
              <TableCell>{formatDate(tx.date)}</TableCell>
              <TableCell>
                <Badge variant={typeBadgeVariant[tx.type]}>
                  {tx.type}
                </Badge>
                {tx.cgtEvent && (
                  <Badge variant="outline" className="ml-1 text-xs">
                    CGT
                  </Badge>
                )}
              </TableCell>
              <TableCell className="text-right">{quantity.toLocaleString()}</TableCell>
              <TableCell className="text-right">{formatCurrency(price, currency)}</TableCell>
              <TableCell className="text-right">
                {fees > 0 ? formatCurrency(fees, currency) : '-'}
              </TableCell>
              <TableCell className="text-right font-medium">
                {formatCurrency(total, currency)}
              </TableCell>
              <TableCell className="max-w-[200px] truncate text-muted-foreground">
                {tx.notes || '-'}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
