'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Asset, Entity, AssetType } from '@prisma/client';

interface AssetFormProps {
  asset?: Asset;
  entities: Entity[];
  mode: 'create' | 'edit';
  defaultEntityId?: string;
  redirectTo?: string;
}

const assetTypes: { value: AssetType; label: string }[] = [
  { value: 'EQUITY', label: 'Equity (Shares)' },
  { value: 'BOND', label: 'Bond (Fixed Income)' },
  { value: 'PROPERTY', label: 'Property' },
  { value: 'CASH', label: 'Cash Account' },
  { value: 'LOAN', label: 'Loan' },
  { value: 'PRIVATE_EQUITY', label: 'Private Equity' },
  { value: 'OTHER', label: 'Other' },
];

const assetDescriptions: { value: string; label: string; types: AssetType[] }[] = [
  // Equity descriptions
  { value: 'ordinary_shares', label: 'Ordinary Shares', types: ['EQUITY'] },
  { value: 'preference_shares', label: 'Preference Shares', types: ['EQUITY'] },
  { value: 'etf', label: 'ETF (Exchange Traded Fund)', types: ['EQUITY'] },
  { value: 'lic', label: 'LIC (Listed Investment Company)', types: ['EQUITY'] },
  { value: 'reit', label: 'REIT (Real Estate Investment Trust)', types: ['EQUITY', 'PROPERTY'] },
  { value: 'stapled_security', label: 'Stapled Security', types: ['EQUITY'] },
  { value: 'unit_trust', label: 'Unit Trust', types: ['EQUITY', 'PRIVATE_EQUITY'] },
  { value: 'warrant', label: 'Warrant', types: ['EQUITY'] },
  { value: 'option', label: 'Option', types: ['EQUITY'] },
  { value: 'convertible_note', label: 'Convertible Note', types: ['EQUITY', 'BOND'] },
  // Bond descriptions
  { value: 'government_bond', label: 'Government Bond', types: ['BOND'] },
  { value: 'corporate_bond', label: 'Corporate Bond', types: ['BOND'] },
  { value: 'hybrid_security', label: 'Hybrid Security', types: ['BOND'] },
  { value: 'term_deposit', label: 'Term Deposit', types: ['BOND', 'CASH'] },
  { value: 'floating_rate_note', label: 'Floating Rate Note', types: ['BOND'] },
  // Property descriptions
  { value: 'residential', label: 'Residential Property', types: ['PROPERTY'] },
  { value: 'commercial', label: 'Commercial Property', types: ['PROPERTY'] },
  { value: 'industrial', label: 'Industrial Property', types: ['PROPERTY'] },
  { value: 'rural', label: 'Rural/Agricultural Property', types: ['PROPERTY'] },
  { value: 'development', label: 'Development Site', types: ['PROPERTY'] },
  // Cash descriptions
  { value: 'savings_account', label: 'Savings Account', types: ['CASH'] },
  { value: 'transaction_account', label: 'Transaction Account', types: ['CASH'] },
  { value: 'offset_account', label: 'Offset Account', types: ['CASH'] },
  { value: 'foreign_currency', label: 'Foreign Currency Holding', types: ['CASH'] },
  // Loan descriptions
  { value: 'related_party_loan', label: 'Related Party Loan', types: ['LOAN'] },
  { value: 'shareholder_loan', label: 'Shareholder Loan', types: ['LOAN'] },
  { value: 'mortgage', label: 'Mortgage', types: ['LOAN'] },
  { value: 'margin_loan', label: 'Margin Loan', types: ['LOAN'] },
  // Private Equity descriptions
  { value: 'private_company', label: 'Private Company Shares', types: ['PRIVATE_EQUITY'] },
  { value: 'venture_capital', label: 'Venture Capital', types: ['PRIVATE_EQUITY'] },
  { value: 'private_fund', label: 'Private Fund', types: ['PRIVATE_EQUITY'] },
  { value: 'partnership', label: 'Partnership Interest', types: ['PRIVATE_EQUITY'] },
  // Other descriptions
  { value: 'cryptocurrency', label: 'Cryptocurrency', types: ['OTHER'] },
  { value: 'collectibles', label: 'Collectibles/Art', types: ['OTHER'] },
  { value: 'precious_metals', label: 'Precious Metals', types: ['OTHER'] },
  { value: 'insurance_policy', label: 'Insurance Policy', types: ['OTHER'] },
  { value: 'other', label: 'Other', types: ['EQUITY', 'BOND', 'PROPERTY', 'CASH', 'LOAN', 'PRIVATE_EQUITY', 'OTHER'] },
];

const countries = [
  { value: 'AU', label: 'Australia' },
  { value: 'US', label: 'United States' },
  { value: 'GB', label: 'United Kingdom' },
  { value: 'NZ', label: 'New Zealand' },
  { value: 'JP', label: 'Japan' },
  { value: 'HK', label: 'Hong Kong' },
  { value: 'SG', label: 'Singapore' },
  { value: 'DE', label: 'Germany' },
  { value: 'FR', label: 'France' },
  { value: 'CH', label: 'Switzerland' },
  { value: 'CA', label: 'Canada' },
  { value: 'CN', label: 'China' },
  { value: 'IN', label: 'India' },
  { value: 'KR', label: 'South Korea' },
  { value: 'TW', label: 'Taiwan' },
  { value: 'IE', label: 'Ireland' },
  { value: 'LU', label: 'Luxembourg' },
  { value: 'NL', label: 'Netherlands' },
  { value: 'SE', label: 'Sweden' },
  { value: 'DK', label: 'Denmark' },
  { value: 'NO', label: 'Norway' },
  { value: 'FI', label: 'Finland' },
  { value: 'IT', label: 'Italy' },
  { value: 'ES', label: 'Spain' },
  { value: 'BR', label: 'Brazil' },
  { value: 'MX', label: 'Mexico' },
  { value: 'ZA', label: 'South Africa' },
  { value: 'AE', label: 'United Arab Emirates' },
  { value: 'IL', label: 'Israel' },
  { value: 'OTHER', label: 'Other' },
];

const currencies = [
  { value: 'AUD', label: 'AUD - Australian Dollar' },
  { value: 'USD', label: 'USD - US Dollar' },
  { value: 'EUR', label: 'EUR - Euro' },
  { value: 'GBP', label: 'GBP - British Pound' },
  { value: 'NZD', label: 'NZD - New Zealand Dollar' },
  { value: 'JPY', label: 'JPY - Japanese Yen' },
  { value: 'HKD', label: 'HKD - Hong Kong Dollar' },
  { value: 'SGD', label: 'SGD - Singapore Dollar' },
  { value: 'CHF', label: 'CHF - Swiss Franc' },
  { value: 'CAD', label: 'CAD - Canadian Dollar' },
  { value: 'CNY', label: 'CNY - Chinese Yuan' },
  { value: 'INR', label: 'INR - Indian Rupee' },
  { value: 'KRW', label: 'KRW - South Korean Won' },
  { value: 'TWD', label: 'TWD - Taiwan Dollar' },
  { value: 'SEK', label: 'SEK - Swedish Krona' },
  { value: 'NOK', label: 'NOK - Norwegian Krone' },
  { value: 'DKK', label: 'DKK - Danish Krone' },
];

// Helper to format currency
function formatCurrency(amount: number, currency: string): string {
  return new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

// Get today's date in YYYY-MM-DD format for date input
function getTodayDate(): string {
  const today = new Date();
  return today.toISOString().split('T')[0];
}

export function AssetForm({ asset, entities, mode, defaultEntityId, redirectTo }: AssetFormProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const assetMetadata = asset?.metadata as { description?: string; country?: string } | null;
  const [selectedType, setSelectedType] = useState<AssetType>(asset?.type || 'EQUITY');
  const [selectedDescription, setSelectedDescription] = useState<string>(assetMetadata?.description || 'ordinary_shares');
  const [selectedCountry, setSelectedCountry] = useState<string>(assetMetadata?.country || 'AU');
  const [selectedCurrency, setSelectedCurrency] = useState<string>(asset?.currency || 'AUD');

  // Asset name field (tracked for validation)
  const [assetName, setAssetName] = useState<string>(asset?.name || '');

  // Initial trade fields (only for create mode)
  const [quantity, setQuantity] = useState<string>('');
  const [unitPrice, setUnitPrice] = useState<string>('');
  const [brokerage, setBrokerage] = useState<string>('');
  const [tradeDate, setTradeDate] = useState<string>(getTodayDate());
  const [notes, setNotes] = useState<string>('');

  const filteredDescriptions = assetDescriptions.filter(d => d.types.includes(selectedType));

  // Computed validation state
  const quantityNum = parseFloat(quantity) || 0;
  const unitPriceNum = parseFloat(unitPrice) || 0;

  const isValidCreate = mode === 'create'
    ? assetName.trim() !== '' &&
      tradeDate !== '' &&
      quantityNum > 0 &&
      unitPriceNum > 0
    : true;

  const isValidEdit = mode === 'edit'
    ? assetName.trim() !== ''
    : true;

  const isFormValid = mode === 'create' ? isValidCreate : isValidEdit;

  // Calculate total
  const brokerageNum = parseFloat(brokerage) || 0;
  const total = (quantityNum * unitPriceNum) + brokerageNum;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError(null);

    const formData = new FormData(event.currentTarget);

    // Validate required fields for create mode
    if (mode === 'create') {
      if (!tradeDate) {
        setError('Trade date is required');
        setIsLoading(false);
        return;
      }
      if (quantityNum <= 0) {
        setError('Quantity must be greater than 0');
        setIsLoading(false);
        return;
      }
      if (unitPriceNum <= 0) {
        setError('Unit price must be greater than 0');
        setIsLoading(false);
        return;
      }
    }

    try {
      let response: Response;

      if (mode === 'create') {
        // Use the new holdings API for creating holdings with required purchase data
        const holdingData = {
          entityId: formData.get('entityId') as string,
          asset: {
            name: formData.get('name') as string,
            code: formData.get('code') as string || undefined,
            type: formData.get('type') as AssetType,
            currency: selectedCurrency,
            metadata: {
              description: selectedDescription,
              country: selectedCountry,
            },
          },
          purchase: {
            date: tradeDate,
            quantity: quantityNum,
            price: unitPriceNum,
            fees: brokerageNum,
            notes: notes || undefined,
          },
        };

        response = await fetch('/api/holdings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(holdingData),
        });
      } else {
        // Use the assets API for editing existing assets
        const assetData = {
          name: formData.get('name') as string,
          code: formData.get('code') as string || undefined,
          type: formData.get('type') as AssetType,
          currency: selectedCurrency,
          entityId: formData.get('entityId') as string,
          metadata: {
            description: selectedDescription,
            country: selectedCountry,
          },
        };

        response = await fetch(`/api/assets/${asset?.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(assetData),
        });
      }

      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || 'Failed to save asset');
      }

      // Redirect to portfolio if we came from there, otherwise to assets list
      const targetUrl = redirectTo || '/dashboard/assets';
      router.push(targetUrl);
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
          <CardTitle>{mode === 'create' ? 'Add New Holding' : 'Edit Asset'}</CardTitle>
          <CardDescription>
            {mode === 'create'
              ? 'Add a new investment to your portfolio with its initial purchase'
              : 'Update asset details'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="entityId">Portfolio</Label>
            <Select name="entityId" defaultValue={asset?.entityId || defaultEntityId || entities[0]?.id}>
              <SelectTrigger>
                <SelectValue placeholder="Select portfolio" />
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
            <Label htmlFor="name">Asset Name <span className="text-destructive">*</span></Label>
            <Input
              id="name"
              name="name"
              value={assetName}
              onChange={(e) => setAssetName(e.target.value)}
              placeholder="Commonwealth Bank"
              required
              className={assetName.trim() === '' ? 'border-destructive/50' : ''}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="code">Code/Ticker (optional)</Label>
              <Input
                id="code"
                name="code"
                defaultValue={asset?.code || ''}
                placeholder="CBA.AX"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="type">Asset Type</Label>
              <Select
                name="type"
                defaultValue={asset?.type || 'EQUITY'}
                onValueChange={(value) => {
                  setSelectedType(value as AssetType);
                  const availableDescriptions = assetDescriptions.filter(d => d.types.includes(value as AssetType));
                  if (!availableDescriptions.find(d => d.value === selectedDescription)) {
                    setSelectedDescription(availableDescriptions[0]?.value || 'other');
                  }
                }}
              >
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
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Select
                value={selectedDescription}
                onValueChange={setSelectedDescription}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select description" />
                </SelectTrigger>
                <SelectContent>
                  {filteredDescriptions.map((desc) => (
                    <SelectItem key={desc.value} value={desc.value}>
                      {desc.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="country">Country</Label>
              <Select
                value={selectedCountry}
                onValueChange={setSelectedCountry}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select country" />
                </SelectTrigger>
                <SelectContent>
                  {countries.map((country) => (
                    <SelectItem key={country.value} value={country.value}>
                      {country.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="currency">Currency</Label>
            <Select
              name="currency"
              value={selectedCurrency}
              onValueChange={setSelectedCurrency}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select currency" />
              </SelectTrigger>
              <SelectContent>
                {currencies.map((curr) => (
                  <SelectItem key={curr.value} value={curr.value}>
                    {curr.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Initial Trade Section - Only show in create mode */}
          {mode === 'create' && (
            <>
              <div className="border-t pt-4 mt-6">
                <h3 className="text-lg font-medium mb-4">Initial Purchase</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Enter the details of your first purchase. You cannot have a holding without a trade.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="tradeDate">Trade Date <span className="text-destructive">*</span></Label>
                <Input
                  id="tradeDate"
                  type="date"
                  value={tradeDate}
                  onChange={(e) => setTradeDate(e.target.value)}
                  max={getTodayDate()}
                  required
                  className={tradeDate === '' ? 'border-destructive/50' : ''}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="quantity">Quantity <span className="text-destructive">*</span></Label>
                  <Input
                    id="quantity"
                    type="number"
                    step="any"
                    min="0.00000001"
                    placeholder="e.g. 1000"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    required
                    className={quantity !== '' && quantityNum <= 0 ? 'border-destructive/50' : ''}
                  />
                  {quantity !== '' && quantityNum <= 0 && (
                    <p className="text-xs text-destructive">Quantity must be greater than 0</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="unitPrice">Unit/Share Price <span className="text-destructive">*</span></Label>
                  <div className="flex gap-2">
                    <Input
                      id="unitPrice"
                      type="number"
                      step="any"
                      min="0.0001"
                      placeholder="e.g. 1.23"
                      value={unitPrice}
                      onChange={(e) => setUnitPrice(e.target.value)}
                      className={`flex-1 ${unitPrice !== '' && unitPriceNum <= 0 ? 'border-destructive/50' : ''}`}
                      required
                    />
                    <span className="flex items-center px-3 bg-muted rounded-md text-sm text-muted-foreground">
                      {selectedCurrency}
                    </span>
                  </div>
                  {unitPrice !== '' && unitPriceNum <= 0 && (
                    <p className="text-xs text-destructive">Price must be greater than 0</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="brokerage">Brokerage</Label>
                <div className="flex gap-2">
                  <Input
                    id="brokerage"
                    type="number"
                    step="any"
                    min="0"
                    placeholder="e.g. 9.99"
                    value={brokerage}
                    onChange={(e) => setBrokerage(e.target.value)}
                    className="flex-1"
                  />
                  <span className="flex items-center px-3 bg-muted rounded-md text-sm text-muted-foreground">
                    {selectedCurrency}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Notes (optional)</Label>
                <Input
                  id="notes"
                  placeholder="Add any notes about this trade..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              {/* Total calculation */}
              {(quantityNum > 0 || unitPriceNum > 0) && (
                <div className="border-t pt-4 flex justify-between items-center">
                  <span className="font-medium">Total</span>
                  <span className="text-xl font-semibold">
                    {formatCurrency(total, selectedCurrency)}
                  </span>
                </div>
              )}
            </>
          )}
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
            {isLoading ? 'Saving...' : mode === 'create' ? 'Add Holding' : 'Save Changes'}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
