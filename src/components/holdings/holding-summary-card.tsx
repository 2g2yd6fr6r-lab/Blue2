'use client';

import { Card, CardContent } from '@/components/ui/card';
import { formatCurrency, formatPercentage } from '@/lib/utils';

interface HoldingSummaryCardProps {
  quantity: number;
  avgCost: number;
  latestPrice: number;
  marketValue: number;
  costBasis: number;
  unrealizedGain: number;
  unrealizedGainPercent: number;
  currency?: string;
}

export function HoldingSummaryCard({
  quantity,
  avgCost,
  latestPrice,
  marketValue,
  costBasis,
  unrealizedGain,
  unrealizedGainPercent,
  currency = 'AUD',
}: HoldingSummaryCardProps) {
  const isGain = unrealizedGain >= 0;

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Quantity</p>
            <p className="text-2xl font-bold">{quantity.toLocaleString()}</p>
          </div>

          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Average Cost</p>
            <p className="text-2xl font-bold">{formatCurrency(avgCost, currency)}</p>
            <p className="text-xs text-muted-foreground">
              Total cost: {formatCurrency(costBasis, currency)}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Current Price</p>
            <p className="text-2xl font-bold">{formatCurrency(latestPrice, currency)}</p>
            <p className="text-xs text-muted-foreground">
              Market value: {formatCurrency(marketValue, currency)}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Unrealized Gain/Loss</p>
            <p className={`text-2xl font-bold ${isGain ? 'text-green-600' : 'text-red-600'}`}>
              {formatCurrency(unrealizedGain, currency)}
            </p>
            <p className={`text-sm ${isGain ? 'text-green-600' : 'text-red-600'}`}>
              {formatPercentage(unrealizedGainPercent)}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
