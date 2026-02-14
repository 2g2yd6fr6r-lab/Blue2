'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Edit } from 'lucide-react';
import { EditDividendDialog } from './edit-dividend-dialog';

interface Dividend {
  id: string;
  date: Date;
  quantity: number;
  pricePerShare: number;
  totalAmount: number;
  entityName: string;
  notes?: string | null;
}

interface Asset {
  id: string;
  name: string;
  code?: string | null;
  currency: string;
}

interface AssetDividendsTableProps {
  dividends: Dividend[];
  asset: Asset;
  canEdit: boolean;
  onUpdate: () => void;
}

export function AssetDividendsTable({ dividends, asset, canEdit, onUpdate }: AssetDividendsTableProps) {
  const [selectedDividend, setSelectedDividend] = useState<Dividend | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  function handleEditClick(dividend: Dividend) {
    setSelectedDividend(dividend);
    setEditDialogOpen(true);
  }

  function handleEditSuccess() {
    onUpdate();
    setSelectedDividend(null);
  }

  if (dividends.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Dividends</CardTitle>
          <CardDescription>No dividends recorded for this asset</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Dividends</CardTitle>
          <CardDescription>Dividend payments received</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date Paid</TableHead>
                <TableHead>Portfolio</TableHead>
                <TableHead className="text-right">Shares Held</TableHead>
                <TableHead className="text-right">Amount/Share</TableHead>
                <TableHead className="text-right">Total Payment</TableHead>
                {canEdit && <TableHead className="w-10"></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {dividends.map((dividend) => (
                <TableRow key={dividend.id}>
                  <TableCell>{formatDate(dividend.date)}</TableCell>
                  <TableCell>{dividend.entityName}</TableCell>
                  <TableCell className="text-right">
                    {dividend.quantity.toLocaleString()}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatCurrency(dividend.pricePerShare, asset.currency)}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {formatCurrency(dividend.totalAmount, asset.currency)}
                  </TableCell>
                  {canEdit && (
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => handleEditClick(dividend)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {selectedDividend && (
        <EditDividendDialog
          dividend={selectedDividend}
          asset={asset}
          open={editDialogOpen}
          onOpenChange={setEditDialogOpen}
          onSuccess={handleEditSuccess}
        />
      )}
    </>
  );
}
