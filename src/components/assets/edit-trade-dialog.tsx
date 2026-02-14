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
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { formatCurrency, formatDate } from '@/lib/utils';
import { AlertTriangle, Loader2 } from 'lucide-react';

interface Trade {
  id: string;
  date: Date;
  type: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  fees: number;
  notes?: string | null;
}

interface Asset {
  id: string;
  name: string;
  code?: string | null;
  currency: string;
}

interface EditTradeDialogProps {
  trade: Trade;
  asset: Asset;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function EditTradeDialog({
  trade,
  asset,
  open,
  onOpenChange,
  onSuccess,
}: EditTradeDialogProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canDelete, setCanDelete] = useState(true);
  const [deleteBlockedReason, setDeleteBlockedReason] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Form state
  const [date, setDate] = useState('');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [fees, setFees] = useState('');
  const [notes, setNotes] = useState('');

  // Initialize form when dialog opens
  useEffect(() => {
    if (open && trade) {
      setDate(new Date(trade.date).toISOString().split('T')[0]);
      setQuantity(trade.quantity.toString());
      setPrice(trade.price.toString());
      setFees(trade.fees.toString());
      setNotes(trade.notes || '');
      setError(null);
      setShowDeleteConfirm(false);

      // Check if transaction can be deleted
      fetchDeleteStatus();
    }
  }, [open, trade]);

  async function fetchDeleteStatus() {
    try {
      const response = await fetch(`/api/transactions/${trade.id}`);
      if (response.ok) {
        const data = await response.json();
        setCanDelete(data.canDelete);
        setDeleteBlockedReason(data.deleteBlockedReason || null);
      }
    } catch {
      // Ignore errors, default to allowing delete
    }
  }

  // Calculate total
  const qty = parseFloat(quantity) || 0;
  const prc = parseFloat(price) || 0;
  const fee = parseFloat(fees) || 0;
  const value = qty * prc;
  const total = trade.type === 'BUY' ? value + fee : value - fee;

  async function handleSave() {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/transactions/${trade.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date,
          quantity: parseFloat(quantity),
          price: parseFloat(price),
          fees: parseFloat(fees) || 0,
          notes: notes || null,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to update transaction');
      }

      onSuccess();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleDelete() {
    setIsDeleting(true);
    setError(null);

    try {
      const response = await fetch(`/api/transactions/${trade.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to delete transaction');
      }

      onSuccess();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsDeleting(false);
      setShowDeleteConfirm(false);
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
            <Badge variant={trade.type === 'BUY' ? 'default' : 'destructive'}>
              {trade.type}
            </Badge>
          </div>
          <DialogTitle>{asset.name}</DialogTitle>
          <DialogDescription>Edit this {trade.type.toLowerCase()} trade</DialogDescription>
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
            <Label htmlFor="date">Trade date</Label>
            <Input
              id="date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              disabled={isLoading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="quantity">Quantity</Label>
            <Input
              id="quantity"
              type="number"
              step="any"
              min="0"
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
                placeholder="0.00"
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

        {!showDeleteConfirm ? (
          <DialogFooter className="flex-row justify-between sm:justify-between">
            <Button
              type="button"
              variant="destructive"
              onClick={() => setShowDeleteConfirm(true)}
              disabled={isLoading || isDeleting || !canDelete}
              title={deleteBlockedReason || undefined}
            >
              Delete
            </Button>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isLoading || isDeleting}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleSave}
                disabled={isLoading || isDeleting || !quantity || !price}
              >
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save
              </Button>
            </div>
          </DialogFooter>
        ) : (
          <div className="space-y-4">
            <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md">
              Are you sure you want to delete this trade? This will reverse any
              position and CGT calculations associated with it.
            </div>
            <DialogFooter className="flex-row justify-end sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowDeleteConfirm(false)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleDelete}
                disabled={isDeleting}
              >
                {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Confirm Delete
              </Button>
            </DialogFooter>
          </div>
        )}

        {!canDelete && deleteBlockedReason && (
          <p className="text-xs text-muted-foreground">{deleteBlockedReason}</p>
        )}
      </DialogContent>
    </Dialog>
  );
}
