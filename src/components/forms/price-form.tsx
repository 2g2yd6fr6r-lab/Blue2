'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Entity, Asset } from '@prisma/client';

interface PriceFormProps {
  entities: Entity[];
  defaultAssetId?: string;
}

export function PriceForm({ entities, defaultAssetId }: PriceFormProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedEntityId, setSelectedEntityId] = useState(entities[0]?.id || '');
  const [selectedAssetId, setSelectedAssetId] = useState(defaultAssetId || '');
  const [assets, setAssets] = useState<Asset[]>([]);

  // Load assets when entity changes
  useEffect(() => {
    if (selectedEntityId) {
      fetch(`/api/assets?entityId=${selectedEntityId}`)
        .then((res) => res.json())
        .then((data) => {
          setAssets(data.assets || []);
          // If we have a default asset, try to select it and its entity
          if (defaultAssetId) {
            const asset = data.assets?.find((a: Asset) => a.id === defaultAssetId);
            if (asset) {
              setSelectedAssetId(defaultAssetId);
            }
          }
        });
    }
  }, [selectedEntityId, defaultAssetId]);

  // Find the entity for the default asset
  useEffect(() => {
    if (defaultAssetId && !selectedAssetId) {
      // Try to find which entity has this asset
      entities.forEach((entity) => {
        fetch(`/api/assets?entityId=${entity.id}`)
          .then((res) => res.json())
          .then((data) => {
            const asset = data.assets?.find((a: Asset) => a.id === defaultAssetId);
            if (asset) {
              setSelectedEntityId(entity.id);
              setSelectedAssetId(defaultAssetId);
            }
          });
      });
    }
  }, [defaultAssetId, entities, selectedAssetId]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError(null);

    const formData = new FormData(event.currentTarget);
    const data = {
      assetId: selectedAssetId,
      date: formData.get('date') as string,
      price: parseFloat(formData.get('price') as string),
      currency: formData.get('currency') as string,
    };

    try {
      const response = await fetch('/api/pricing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || 'Failed to save price');
      }

      router.push('/dashboard/pricing');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsLoading(false);
    }
  }

  const selectedAsset = assets.find((a) => a.id === selectedAssetId);

  return (
    <form onSubmit={onSubmit}>
      <Card>
        <CardHeader>
          <CardTitle>Add Price</CardTitle>
          <CardDescription>Enter a manual price for an asset</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md">
              {error}
            </div>
          )}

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
          </div>

          <div className="space-y-2">
            <Label htmlFor="date">Price Date</Label>
            <Input
              id="date"
              name="date"
              type="date"
              defaultValue={new Date().toISOString().split('T')[0]}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="price">Price</Label>
              <Input
                id="price"
                name="price"
                type="number"
                step="any"
                min="0"
                placeholder="100.50"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="currency">Currency</Label>
              <Select name="currency" defaultValue={selectedAsset?.currency || 'AUD'}>
                <SelectTrigger>
                  <SelectValue placeholder="Select currency" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="AUD">AUD</SelectItem>
                  <SelectItem value="USD">USD</SelectItem>
                  <SelectItem value="EUR">EUR</SelectItem>
                  <SelectItem value="GBP">GBP</SelectItem>
                  <SelectItem value="NZD">NZD</SelectItem>
                </SelectContent>
              </Select>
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
          <Button type="submit" disabled={isLoading || !selectedAssetId}>
            {isLoading ? 'Saving...' : 'Save Price'}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
