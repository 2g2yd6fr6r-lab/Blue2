'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import { AssetTradesTable } from './asset-trades-table';
import { AssetDividendsTable } from './asset-dividends-table';
import { AddTradeDialog } from './add-trade-dialog';
import { AddDividendDialog } from './add-dividend-dialog';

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

interface AssetTradesContentProps {
  trades: Trade[];
  dividends: Dividend[];
  asset: Asset;
  entityId: string;
  currentQuantity: number;
  canEdit: boolean;
}

export function AssetTradesContent({
  trades,
  dividends,
  asset,
  entityId,
  currentQuantity,
  canEdit,
}: AssetTradesContentProps) {
  const router = useRouter();
  const [addTradeOpen, setAddTradeOpen] = useState(false);
  const [addDividendOpen, setAddDividendOpen] = useState(false);

  function handleUpdate() {
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Action buttons */}
      {canEdit && (
        <div className="flex gap-2 justify-end">
          <Button variant="outline" onClick={() => setAddTradeOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add trade
          </Button>
          <Button variant="outline" onClick={() => setAddDividendOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add dividend
          </Button>
        </div>
      )}

      {/* Tables */}
      <AssetTradesTable
        trades={trades}
        asset={asset}
        canEdit={canEdit}
        onUpdate={handleUpdate}
      />
      <AssetDividendsTable
        dividends={dividends}
        asset={asset}
        canEdit={canEdit}
        onUpdate={handleUpdate}
      />

      {/* Add dialogs */}
      <AddTradeDialog
        asset={asset}
        entityId={entityId}
        open={addTradeOpen}
        onOpenChange={setAddTradeOpen}
        onSuccess={handleUpdate}
      />
      <AddDividendDialog
        asset={asset}
        entityId={entityId}
        currentQuantity={currentQuantity}
        open={addDividendOpen}
        onOpenChange={setAddDividendOpen}
        onSuccess={handleUpdate}
      />
    </div>
  );
}
