'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Edit } from 'lucide-react';
import { EditTradeDialog } from './edit-trade-dialog';

interface Trade {
  id: string;
  date: Date;
  type: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  fees: number;
  entityName: string;
  notes?: string | null;
}

interface Asset {
  id: string;
  name: string;
  code?: string | null;
  currency: string;
}

interface AssetTradesTableProps {
  trades: Trade[];
  asset: Asset;
  canEdit: boolean;
  onUpdate: () => void;
}

export function AssetTradesTable({ trades, asset, canEdit, onUpdate }: AssetTradesTableProps) {
  const [selectedTrade, setSelectedTrade] = useState<Trade | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  function handleEditClick(trade: Trade) {
    setSelectedTrade(trade);
    setEditDialogOpen(true);
  }

  function handleEditSuccess() {
    onUpdate();
    setSelectedTrade(null);
  }

  if (trades.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Trades</CardTitle>
          <CardDescription>No trades recorded for this asset</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Trades</CardTitle>
          <CardDescription>Buy and sell transactions</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Portfolio</TableHead>
                <TableHead className="text-right">Quantity</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead className="text-right">Fees</TableHead>
                <TableHead className="text-right">Value</TableHead>
                {canEdit && <TableHead className="w-10"></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {trades.map((trade) => {
                const value = trade.quantity * trade.price;
                const totalWithFees = trade.type === 'BUY'
                  ? value + trade.fees
                  : value - trade.fees;

                return (
                  <TableRow key={trade.id}>
                    <TableCell>{formatDate(trade.date)}</TableCell>
                    <TableCell>
                      <Badge
                        variant={trade.type === 'BUY' ? 'default' : 'destructive'}
                      >
                        {trade.type}
                      </Badge>
                    </TableCell>
                    <TableCell>{trade.entityName}</TableCell>
                    <TableCell className="text-right">
                      {trade.quantity.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(trade.price, asset.currency)}
                    </TableCell>
                    <TableCell className="text-right">
                      {trade.fees > 0 ? formatCurrency(trade.fees, asset.currency) : '-'}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatCurrency(totalWithFees, asset.currency)}
                    </TableCell>
                    {canEdit && (
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handleEditClick(trade)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {selectedTrade && (
        <EditTradeDialog
          trade={selectedTrade}
          asset={asset}
          open={editDialogOpen}
          onOpenChange={setEditDialogOpen}
          onSuccess={handleEditSuccess}
        />
      )}
    </>
  );
}
