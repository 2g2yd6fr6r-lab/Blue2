'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { TransactionType, Parcel } from '@prisma/client';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Plus } from 'lucide-react';

interface QuickTransactionFormProps {
  portfolioId: string;
  assetId: string;
  assetName: string;
  currency?: string;
  canEdit?: boolean;
}

const transactionTypes: { value: TransactionType; label: string; description: string }[] = [
  { value: 'BUY', label: 'Buy', description: 'Purchase more units' },
  { value: 'SELL', label: 'Sell', description: 'Sell existing units' },
  { value: 'DIVIDEND', label: 'Dividend', description: 'Dividend payment received' },
  { value: 'INTEREST', label: 'Interest', description: 'Interest payment received' },
];

export function QuickTransactionForm({
  portfolioId,
  assetId,
  assetName,
  currency = 'AUD',
  canEdit = true,
}: QuickTransactionFormProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form fields
  const [transactionType, setTransactionType] = useState<TransactionType>('BUY');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [fees, setFees] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedParcelId, setSelectedParcelId] = useState('');

  // Parcels for SELL transactions
  const [parcels, setParcels] = useState<Parcel[]>([]);

  // Reset form when dialog opens/closes
  useEffect(() => {
    if (open) {
      setTransactionType('BUY');
      setDate(new Date().toISOString().split('T')[0]);
      setQuantity('');
      setPrice('');
      setFees('');
      setNotes('');
      setSelectedParcelId('');
      setError(null);
    }
  }, [open]);

  // Load parcels when SELL is selected
  useEffect(() => {
    if (open && transactionType === 'SELL') {
      fetch(`/api/parcels?entityId=${portfolioId}&assetId=${assetId}`)
        .then((res) => res.json())
        .then((data) => setParcels(data.parcels || []))
        .catch(() => setParcels([]));
    } else {
      setParcels([]);
    }
  }, [open, transactionType, portfolioId, assetId]);

  const totalAmount = useMemo(() => {
    const qty = parseFloat(quantity) || 0;
    const prc = parseFloat(price) || 0;
    const fee = parseFloat(fees) || 0;
    if (transactionType === 'BUY') {
      return qty * prc + fee;
    } else if (transactionType === 'SELL') {
      return qty * prc - fee;
    }
    return qty * prc;
  }, [quantity, price, fees, transactionType]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError(null);

    const payload = {
      type: transactionType,
      date,
      quantity: parseFloat(quantity),
      price: parseFloat(price),
      fees: parseFloat(fees) || 0,
      notes: notes || undefined,
      parcelId: selectedParcelId || undefined,
    };

    try {
      const response = await fetch(
        `/api/portfolios/${portfolioId}/holdings/${assetId}/transactions`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );

      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || 'Failed to add transaction');
      }

      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsLoading(false);
    }
  }

  const isQuantityRequired = ['BUY', 'SELL', 'DIVIDEND', 'INTEREST'].includes(transactionType);
  const showParcelSelector = transactionType === 'SELL' && parcels.length > 0;

  const isFormValid =
    parseFloat(quantity) > 0 && parseFloat(price) >= 0 && date.length > 0;

  if (!canEdit) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="mr-2 h-4 w-4" />
          Add Transaction
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <form onSubmit={onSubmit}>
          <DialogHeader>
            <DialogTitle>Add Transaction</DialogTitle>
            <DialogDescription>
              Record a transaction for {assetName}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            {error && (
              <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="type">Transaction Type</Label>
              <Select
                value={transactionType}
                onValueChange={(v) => setTransactionType(v as TransactionType)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {transactionTypes.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="date">Date</Label>
              <Input
                id="date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            {showParcelSelector && (
              <div className="space-y-2">
                <Label htmlFor="parcel">Select Parcel (optional)</Label>
                <Select value={selectedParcelId} onValueChange={setSelectedParcelId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Use FIFO (default)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Use FIFO (oldest first)</SelectItem>
                    {parcels.map((parcel) => (
                      <SelectItem key={parcel.id} value={parcel.id}>
                        {formatDate(parcel.acquiredDate)} -{' '}
                        {Number(parcel.remainingQuantity).toLocaleString()} units @{' '}
                        {formatCurrency(Number(parcel.costBase) / Number(parcel.quantity), currency)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="quantity">
                  {transactionType === 'DIVIDEND' || transactionType === 'INTEREST'
                    ? 'Units Held'
                    : 'Quantity'}
                </Label>
                <Input
                  id="quantity"
                  type="number"
                  step="any"
                  min="0"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="100"
                  required={isQuantityRequired}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="price">
                  {transactionType === 'DIVIDEND' || transactionType === 'INTEREST'
                    ? 'Per Unit'
                    : 'Price per Unit'}
                </Label>
                <Input
                  id="price"
                  type="number"
                  step="any"
                  min="0"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="10.50"
                  required
                />
              </div>
            </div>

            {(transactionType === 'BUY' || transactionType === 'SELL') && (
              <div className="space-y-2">
                <Label htmlFor="fees">Brokerage/Fees</Label>
                <Input
                  id="fees"
                  type="number"
                  step="any"
                  min="0"
                  value={fees}
                  onChange={(e) => setFees(e.target.value)}
                  placeholder="9.95"
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Input
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional notes..."
              />
            </div>

            {totalAmount > 0 && (
              <div className="bg-muted p-3 rounded-lg text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {transactionType === 'BUY'
                      ? 'Total Cost'
                      : transactionType === 'SELL'
                      ? 'Net Proceeds'
                      : 'Total Amount'}
                  </span>
                  <span className="font-semibold">{formatCurrency(totalAmount, currency)}</span>
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading || !isFormValid}>
              {isLoading ? 'Adding...' : 'Add Transaction'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
