'use client';

import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { formatCurrency } from '@/lib/utils';
import { AlertTriangle, Loader2 } from 'lucide-react';

interface Asset {
  id: string;
  name: string;
  code?: string | null;
  currency: string;
}

interface AddDividendDialogProps {
  asset: Asset;
  entityId: string;
  currentQuantity: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function AddDividendDialog({
  asset,
  entityId,
  currentQuantity,
  open,
  onOpenChange,
  onSuccess,
}: AddDividendDialogProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [date, setDate] = useState('');
  const [quantity, setQuantity] = useState('');
  const [pricePerShare, setPricePerShare] = useState('');
  const [notes, setNotes] = useState('');

  // Initialize form when dialog opens
  useEffect(() => {
    if (open) {
      setDate(new Date().toISOString().split('T')[0]);
      setQuantity(currentQuantity.toString());
      setPricePerShare('');
      setNotes('');
      setError(null);
    }
  }, [open, currentQuantity]);

  // Calculate total
  const qty = parseFloat(quantity) || 0;
  const pps = parseFloat(pricePerShare) || 0;
  const total = qty * pps;

  async function handleSave() {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entityId,
          assetId: asset.id,
          type: 'DIVIDEND',
          date,
          quantity: parseFloat(quantity),
          price: parseFloat(pricePerShare),
          fees: 0,
          notes: notes || undefined,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to create dividend');
      }

      onSuccess();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2 mb-1">
            {asset.code && (
              <span className="text-muted-foreground font-medium">{asset.code}</span>
            )}
          </div>
          <DialogTitle>{asset.name}</DialogTitle>
          <DialogDescription>Record a dividend payment</DialogDescription>
        </DialogHeader>

        <Separator />

        {error && (
          <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            {error}
          </div>
        )}

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="date">Date paid</Label>
            <Input
              id="date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              disabled={isLoading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="quantity">Shares held</Label>
            <Input
              id="quantity"
              type="number"
              step="any"
              min="0"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              disabled={isLoading}
            />
            <p className="text-xs text-muted-foreground">
              Number of shares held at the dividend record date
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="pricePerShare">Amount per share</Label>
            <div className="flex gap-2">
              <Input
                id="pricePerShare"
                type="number"
                step="any"
                min="0"
                placeholder="0.50"
                value={pricePerShare}
                onChange={(e) => setPricePerShare(e.target.value)}
                disabled={isLoading}
                className="flex-1"
              />
              <span className="flex items-center px-3 bg-muted rounded-md text-sm text-muted-foreground">
                {asset.currency}
              </span>
            </div>
          </div>

          <Separator />

          <div className="flex justify-between items-center">
            <span className="font-medium">Gross payment</span>
            <span className="text-lg font-bold">
              {formatCurrency(total, asset.currency)}
            </span>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Input
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add notes..."
              disabled={isLoading}
            />
          </div>
        </div>

        <Separator />

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={isLoading || !quantity || !pricePerShare || !date}
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Add Dividend
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
