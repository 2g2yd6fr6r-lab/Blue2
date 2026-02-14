'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Asset, AssetType } from '@prisma/client';
import { formatCurrency } from '@/lib/utils';

interface AddHoldingFormProps {
  portfolioId: string;
  portfolioName: string;
  existingAssets: Asset[];
}

const assetTypes: { value: AssetType; label: string }[] = [
  { value: 'EQUITY', label: 'Equity (Stock)' },
  { value: 'BOND', label: 'Bond' },
  { value: 'PROPERTY', label: 'Property' },
  { value: 'CASH', label: 'Cash' },
  { value: 'PRIVATE_EQUITY', label: 'Private Equity' },
  { value: 'LOAN', label: 'Loan' },
  { value: 'OTHER', label: 'Other' },
];

const currencies = ['AUD', 'USD', 'GBP', 'EUR', 'NZD', 'JPY', 'HKD', 'SGD'];

export function AddHoldingForm({ portfolioId, portfolioName, existingAssets }: AddHoldingFormProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form mode
  const [mode, setMode] = useState<'new' | 'existing'>('new');

  // New asset fields
  const [assetName, setAssetName] = useState('');
  const [assetCode, setAssetCode] = useState('');
  const [assetType, setAssetType] = useState<AssetType>('EQUITY');
  const [currency, setCurrency] = useState('AUD');

  // Existing asset selection
  const [selectedAssetId, setSelectedAssetId] = useState('');

  // Transaction fields
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [fees, setFees] = useState('');
  const [notes, setNotes] = useState('');

  // Calculate total cost
  const totalCost = useMemo(() => {
    const qty = parseFloat(quantity) || 0;
    const prc = parseFloat(price) || 0;
    const fee = parseFloat(fees) || 0;
    return qty * prc + fee;
  }, [quantity, price, fees]);

  // Filter existing assets to those without a position in this portfolio
  const availableAssets = existingAssets;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError(null);

    const transactionData = {
      date,
      quantity: parseFloat(quantity),
      price: parseFloat(price),
      fees: parseFloat(fees) || 0,
      notes: notes || undefined,
    };

    let payload;
    if (mode === 'new') {
      payload = {
        mode: 'new',
        asset: {
          name: assetName,
          code: assetCode || undefined,
          type: assetType,
          currency,
        },
        transaction: transactionData,
      };
    } else {
      payload = {
        mode: 'existing',
        assetId: selectedAssetId,
        transaction: transactionData,
      };
    }

    try {
      const response = await fetch(`/api/portfolios/${portfolioId}/holdings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || 'Failed to add holding');
      }

      const result = await response.json();
      router.push(`/dashboard/portfolios/${portfolioId}/holdings/${result.asset.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsLoading(false);
    }
  }

  const isNewAssetValid = assetName.trim().length > 0;
  const isExistingAssetValid = selectedAssetId.length > 0;
  const isTransactionValid =
    parseFloat(quantity) > 0 && parseFloat(price) >= 0 && date.length > 0;

  const isFormValid =
    isTransactionValid && (mode === 'new' ? isNewAssetValid : isExistingAssetValid);

  return (
    <form onSubmit={onSubmit}>
      <Card>
        <CardHeader>
          <CardTitle>Add Holding to {portfolioName}</CardTitle>
          <CardDescription>
            Add an asset with its initial purchase transaction
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {error && (
            <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md">
              {error}
            </div>
          )}

          {/* Asset Selection */}
          <Tabs value={mode} onValueChange={(v) => setMode(v as 'new' | 'existing')}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="new">New Asset</TabsTrigger>
              <TabsTrigger value="existing" disabled={availableAssets.length === 0}>
                Select Existing
              </TabsTrigger>
            </TabsList>

            <TabsContent value="new" className="space-y-4 mt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="assetName">Asset Name *</Label>
                  <Input
                    id="assetName"
                    value={assetName}
                    onChange={(e) => setAssetName(e.target.value)}
                    placeholder="e.g., Commonwealth Bank"
                    required={mode === 'new'}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="assetCode">Ticker/Code</Label>
                  <Input
                    id="assetCode"
                    value={assetCode}
                    onChange={(e) => setAssetCode(e.target.value.toUpperCase())}
                    placeholder="e.g., CBA"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="assetType">Asset Type</Label>
                  <Select value={assetType} onValueChange={(v) => setAssetType(v as AssetType)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {assetTypes.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="currency">Currency</Label>
                  <Select value={currency} onValueChange={setCurrency}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select currency" />
                    </SelectTrigger>
                    <SelectContent>
                      {currencies.map((curr) => (
                        <SelectItem key={curr} value={curr}>
                          {curr}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="existing" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label htmlFor="existingAsset">Select Asset</Label>
                <Select value={selectedAssetId} onValueChange={setSelectedAssetId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose an asset..." />
                  </SelectTrigger>
                  <SelectContent>
                    {availableAssets.map((asset) => (
                      <SelectItem key={asset.id} value={asset.id}>
                        {asset.name} {asset.code && `(${asset.code})`} - {asset.type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {availableAssets.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No existing assets available. Create a new asset instead.
                </p>
              )}
            </TabsContent>
          </Tabs>

          {/* Transaction Details */}
          <div className="border-t pt-6">
            <h3 className="text-lg font-medium mb-4">Initial Purchase</h3>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="date">Purchase Date *</Label>
                <Input
                  id="date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="quantity">Quantity *</Label>
                  <Input
                    id="quantity"
                    type="number"
                    step="any"
                    min="0"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="100"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="price">Price per Unit *</Label>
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
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Input
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional notes about this purchase..."
                />
              </div>

              {/* Total Cost Display */}
              {totalCost > 0 && (
                <div className="bg-muted p-4 rounded-lg">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Total Cost</span>
                    <span className="text-lg font-semibold">
                      {formatCurrency(totalCost, mode === 'new' ? currency : 'AUD')}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {quantity} units @ {formatCurrency(parseFloat(price) || 0, mode === 'new' ? currency : 'AUD')}
                    {parseFloat(fees) > 0 && ` + ${formatCurrency(parseFloat(fees), mode === 'new' ? currency : 'AUD')} fees`}
                  </div>
                </div>
              )}
            </div>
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
          <Button type="submit" disabled={isLoading || !isFormValid}>
            {isLoading ? 'Adding Holding...' : 'Add Holding'}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
