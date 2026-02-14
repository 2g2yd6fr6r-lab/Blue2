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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { formatCurrency, formatDate } from '@/lib/utils';
import { AlertTriangle, Loader2 } from 'lucide-react';

interface Asset {
  id: string;
  name: string;
  code?: string | null;
  currency: string;
}

interface Parcel {
  id: string;
  acquiredDate: Date;
  remainingQuantity: number;
  costBase: number;
  quantity: number;
}

interface AddTradeDialogProps {
  asset: Asset;
  entityId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function AddTradeDialog({
  asset,
  entityId,
  open,
  onOpenChange,
  onSuccess,
}: AddTradeDialogProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [tradeType, setTradeType] = useState<'BUY' | 'SELL'>('BUY');
  const [date, setDate] = useState('');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [fees, setFees] = useState('');
  const [notes, setNotes] = useState('');
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [selectedParcelId, setSelectedParcelId] = useState<string>('');

  // Initialize form when dialog opens
  useEffect(() => {
    if (open) {
      setDate(new Date().toISOString().split('T')[0]);
      setQuantity('');
      setPrice('');
      setFees('');
      setNotes('');
      setTradeType('BUY');
      setSelectedParcelId('');
      setError(null);
    }
  }, [open]);

  // Load parcels when trade type is SELL
  useEffect(() => {
    if (tradeType === 'SELL' && open) {
      fetch(`/api/parcels?entityId=${entityId}&assetId=${asset.id}`)
        .then((res) => res.json())
        .then((data) => setParcels(data.parcels || []))
        .catch(() => setParcels([]));
    } else {
      setParcels([]);
    }
  }, [tradeType, open, entityId, asset.id]);

  // Calculate total
  const qty = parseFloat(quantity) || 0;
  const prc = parseFloat(price) || 0;
  const fee = parseFloat(fees) || 0;
  const value = qty * prc;
  const total = tradeType === 'BUY' ? value + fee : value - fee;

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
          type: tradeType,
          date,
          quantity: parseFloat(quantity),
          price: parseFloat(price),
          fees: parseFloat(fees) || 0,
          notes: notes || undefined,
          parcelId: selectedParcelId || undefined,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to create trade');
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
          <DialogDescription>Add a new trade for this holding</DialogDescription>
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
            <Label htmlFor="tradeType">Trade type</Label>
            <Select
              value={tradeType}
              onValueChange={(v) => setTradeType(v as 'BUY' | 'SELL')}
              disabled={isLoading}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="BUY">Buy trade</SelectItem>
                <SelectItem value="SELL">Sell trade</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="date">Trade date</Label>
            <Input
              id="date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              disabled={isLoading}
            />
          </div>

          {tradeType === 'SELL' && parcels.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor="parcelId">Select parcel (optional)</Label>
              <Select
                value={selectedParcelId}
                onValueChange={setSelectedParcelId}
                disabled={isLoading}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Use FIFO (oldest first)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Use FIFO (oldest first)</SelectItem>
                  {parcels.map((parcel) => (
                    <SelectItem key={parcel.id} value={parcel.id}>
                      {formatDate(parcel.acquiredDate)} - {Number(parcel.remainingQuantity).toLocaleString()} units @{' '}
                      {formatCurrency(Number(parcel.costBase) / Number(parcel.quantity), asset.currency)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="quantity">Quantity</Label>
            <Input
              id="quantity"
              type="number"
              step="any"
              min="0"
              placeholder="100"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              disabled={isLoading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="price">Unit/share price</Label>
            <div className="flex gap-2">
              <Input
                id="price"
                type="number"
                step="any"
                min="0"
                placeholder="10.50"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                disabled={isLoading}
                className="flex-1"
              />
              <span className="flex items-center px-3 bg-muted rounded-md text-sm text-muted-foreground">
                {asset.currency}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="fees">Brokerage (optional)</Label>
            <div className="flex gap-2">
              <Input
                id="fees"
                type="number"
                step="any"
                min="0"
                placeholder="9.95"
                value={fees}
                onChange={(e) => setFees(e.target.value)}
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
            <span className="font-medium">Total</span>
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
            disabled={isLoading || !quantity || !price || !date}
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Add Trade
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
