'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Entity, Asset, TransactionType, Parcel } from '@prisma/client';
import { formatCurrency, formatDate } from '@/lib/utils';

interface TransactionFormProps {
  entities: Entity[];
  defaultEntityId?: string;
  defaultAssetId?: string;
}

const transactionTypes: { value: TransactionType; label: string }[] = [
  { value: 'BUY', label: 'Buy' },
  { value: 'SELL', label: 'Sell' },
  { value: 'DIVIDEND', label: 'Dividend' },
  { value: 'INTEREST', label: 'Interest' },
  { value: 'EXPENSE', label: 'Expense' },
  { value: 'CAPITAL_RETURN', label: 'Capital Return' },
];

export function TransactionForm({ entities, defaultEntityId, defaultAssetId }: TransactionFormProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedEntityId, setSelectedEntityId] = useState(defaultEntityId || entities[0]?.id || '');
  const [selectedAssetId, setSelectedAssetId] = useState(defaultAssetId || '');
  const [transactionType, setTransactionType] = useState<TransactionType>('BUY');
  const [assets, setAssets] = useState<Asset[]>([]);
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [selectedParcelId, setSelectedParcelId] = useState<string>('');

  // Load assets when entity changes
  useEffect(() => {
    if (selectedEntityId) {
      fetch(`/api/assets?entityId=${selectedEntityId}`)
        .then((res) => res.json())
        .then((data) => {
          setAssets(data.assets || []);
          if (defaultAssetId && data.assets?.find((a: Asset) => a.id === defaultAssetId)) {
            setSelectedAssetId(defaultAssetId);
          } else {
            setSelectedAssetId('');
          }
        });
    }
  }, [selectedEntityId, defaultAssetId]);

  // Load parcels when asset changes and type is SELL
  useEffect(() => {
    if (selectedAssetId && transactionType === 'SELL') {
      fetch(`/api/parcels?entityId=${selectedEntityId}&assetId=${selectedAssetId}`)
        .then((res) => res.json())
        .then((data) => setParcels(data.parcels || []))
        .catch(() => setParcels([]));
    } else {
      setParcels([]);
    }
  }, [selectedEntityId, selectedAssetId, transactionType]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError(null);

    const formData = new FormData(event.currentTarget);
    const data = {
      entityId: selectedEntityId,
      assetId: selectedAssetId,
      type: transactionType,
      date: formData.get('date') as string,
      quantity: parseFloat(formData.get('quantity') as string),
      price: parseFloat(formData.get('price') as string),
      fees: parseFloat(formData.get('fees') as string) || 0,
      notes: formData.get('notes') as string || undefined,
      parcelId: selectedParcelId || undefined,
    };

    try {
      const response = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || 'Failed to create transaction');
      }

      router.push('/dashboard/transactions');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <Card>
        <CardHeader>
          <CardTitle>Record Transaction</CardTitle>
          <CardDescription>Add a new buy, sell, dividend, or other transaction</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="entityId">Entity</Label>
              <Select value={selectedEntityId} onValueChange={setSelectedEntityId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select entity" />
                </SelectTrigger>
                <SelectContent>
                  {entities.map((entity) => (
                    <SelectItem key={entity.id} value={entity.id}>
                      {entity.name} ({entity.type})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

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
          </div>

          <div className="space-y-2">
            <Label htmlFor="assetId">Asset</Label>
            <Select value={selectedAssetId} onValueChange={setSelectedAssetId}>
              <SelectTrigger>
                <SelectValue placeholder="Select asset" />
              </SelectTrigger>
              <SelectContent>
                {assets.map((asset) => (
                  <SelectItem key={asset.id} value={asset.id}>
                    {asset.name} {asset.code && `(${asset.code})`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {assets.length === 0 && selectedEntityId && (
              <p className="text-xs text-muted-foreground">
                No assets found for this entity.{' '}
                <a href={`/dashboard/assets/new?entityId=${selectedEntityId}`} className="text-primary">
                  Create one
                </a>
              </p>
            )}
          </div>

          {transactionType === 'SELL' && parcels.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor="parcelId">Select Parcel (optional - FIFO if not selected)</Label>
              <Select value={selectedParcelId} onValueChange={setSelectedParcelId}>
                <SelectTrigger>
                  <SelectValue placeholder="Use FIFO (default)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Use FIFO (oldest first)</SelectItem>
                  {parcels.map((parcel) => (
                    <SelectItem key={parcel.id} value={parcel.id}>
                      {formatDate(parcel.acquiredDate)} - {Number(parcel.remainingQuantity).toLocaleString()} units @{' '}
                      {formatCurrency(Number(parcel.costBase) / Number(parcel.quantity))}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="date">Date</Label>
            <Input
              id="date"
              name="date"
              type="date"
              defaultValue={new Date().toISOString().split('T')[0]}
              required
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="quantity">Quantity</Label>
              <Input
                id="quantity"
                name="quantity"
                type="number"
                step="any"
                min="0"
                placeholder="100"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="price">
                Price per unit
                {transactionType === 'DIVIDEND' && ' (per share)'}
              </Label>
              <Input
                id="price"
                name="price"
                type="number"
                step="any"
                min="0"
                placeholder="10.50"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="fees">Fees (optional)</Label>
              <Input
                id="fees"
                name="fees"
                type="number"
                step="any"
                min="0"
                placeholder="9.95"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Input
              id="notes"
              name="notes"
              placeholder="Additional notes..."
            />
          </div>
        </CardContent>
        <CardFooter className="flex justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.back()}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isLoading || !selectedEntityId || !selectedAssetId}>
            {isLoading ? 'Saving...' : 'Record Transaction'}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
