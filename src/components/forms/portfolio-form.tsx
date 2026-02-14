'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Entity, EntityType } from '@prisma/client';

interface PortfolioFormProps {
  entity?: Entity;
  mode: 'create' | 'edit';
}

export function PortfolioForm({ entity, mode }: PortfolioFormProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError(null);

    const formData = new FormData(event.currentTarget);
    const data = {
      name: formData.get('name') as string,
      type: formData.get('type') as EntityType,
      abn: formData.get('abn') as string || undefined,
      tfn: formData.get('tfn') as string || undefined,
      taxYearEnd: parseInt(formData.get('taxYearEnd') as string) || 6,
    };

    try {
      const url = mode === 'create' ? '/api/entities' : `/api/entities/${entity?.id}`;
      const method = mode === 'create' ? 'POST' : 'PUT';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || 'Failed to save portfolio');
      }

      router.push('/dashboard/portfolios');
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
          <CardTitle>{mode === 'create' ? 'Create Portfolio' : 'Edit Portfolio'}</CardTitle>
          <CardDescription>
            {mode === 'create'
              ? 'Add a new trust, company, or personal portfolio'
              : 'Update portfolio details'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="name">Portfolio Name</Label>
            <Input
              id="name"
              name="name"
              defaultValue={entity?.name}
              placeholder="Family Trust"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="type">Portfolio Type</Label>
            <Select name="type" defaultValue={entity?.type || 'TRUST'}>
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="TRUST">Trust</SelectItem>
                <SelectItem value="COMPANY">Company</SelectItem>
                <SelectItem value="PERSONAL">Personal</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="abn">ABN (optional)</Label>
              <Input
                id="abn"
                name="abn"
                defaultValue={entity?.abn || ''}
                placeholder="12 345 678 901"
                maxLength={14}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="tfn">TFN (optional)</Label>
              <Input
                id="tfn"
                name="tfn"
                defaultValue={entity?.tfn || ''}
                placeholder="123 456 789"
                maxLength={11}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="taxYearEnd">Tax Year End Month</Label>
            <Select name="taxYearEnd" defaultValue={String(entity?.taxYearEnd || 6)}>
              <SelectTrigger>
                <SelectValue placeholder="Select month" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="6">June (Standard AU)</SelectItem>
                <SelectItem value="12">December</SelectItem>
                <SelectItem value="3">March</SelectItem>
                <SelectItem value="9">September</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Australian financial year typically ends June 30
            </p>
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
          <Button type="submit" disabled={isLoading}>
            {isLoading ? 'Saving...' : mode === 'create' ? 'Create Portfolio' : 'Save Changes'}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
