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
import { formatCurrency } from '@/lib/utils';
import { AlertTriangle, Loader2 } from 'lucide-react';

interface Dividend {
  id: string;
  date: Date;
  quantity: number;
  pricePerShare: number;
  totalAmount: number;
  notes?: string | null;
}

interface Asset {
  id: string;
  name: string;
  code?: string | null;
  currency: string;
}

interface EditDividendDialogProps {
  dividend: Dividend;
  asset: Asset;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function EditDividendDialog({
  dividend,
  asset,
  open,
  onOpenChange,
  onSuccess,
}: EditDividendDialogProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Form state
  const [date, setDate] = useState('');
  const [quantity, setQuantity] = useState('');
  const [pricePerShare, setPricePerShare] = useState('');
  const [notes, setNotes] = useState('');

  // Initialize form when dialog opens
  useEffect(() => {
    if (open && dividend) {
      setDate(new Date(dividend.date).toISOString().split('T')[0]);
      setQuantity(dividend.quantity.toString());
      setPricePerShare(dividend.pricePerShare.toString());
      setNotes((dividend as { notes?: string | null }).notes || '');
      setError(null);
      setShowDeleteConfirm(false);
    }
  }, [open, dividend]);

  // Calculate total
  const qty = parseFloat(quantity) || 0;
  const pps = parseFloat(pricePerShare) || 0;
  const total = qty * pps;

  async function handleSave() {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/transactions/${dividend.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date,
          quantity: parseFloat(quantity),
          price: parseFloat(pricePerShare),
          notes: notes || null,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to update dividend');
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
      const response = await fetch(`/api/transactions/${dividend.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to delete dividend');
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
            <Badge variant="secondary">DIVIDEND</Badge>
          </div>
          <DialogTitle>{asset.name}</DialogTitle>
          <DialogDescription>Edit this dividend payment</DialogDescription>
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

        {!showDeleteConfirm ? (
          <DialogFooter className="flex-row justify-between sm:justify-between">
            <Button
              type="button"
              variant="destructive"
              onClick={() => setShowDeleteConfirm(true)}
              disabled={isLoading || isDeleting}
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
                disabled={isLoading || isDeleting || !quantity || !pricePerShare}
              >
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save
              </Button>
            </div>
          </DialogFooter>
        ) : (
          <div className="space-y-4">
            <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md">
              Are you sure you want to delete this dividend? This action cannot be undone.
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
      </DialogContent>
    </Dialog>
  );
}
