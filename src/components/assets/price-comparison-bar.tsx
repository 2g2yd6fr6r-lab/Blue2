'use client';

import { cn } from '@/lib/utils';

interface PriceComparisonBarProps {
  currentPrice: number;
  averageCost: number;
  currency: string;
}

export function PriceComparisonBar({
  currentPrice,
  averageCost,
  currency,
}: PriceComparisonBarProps) {
  // Calculate the percentage position of each price relative to the range
  const maxPrice = Math.max(currentPrice, averageCost) * 1.1; // 10% padding
  const currentPercent = (currentPrice / maxPrice) * 100;
  const avgPercent = (averageCost / maxPrice) * 100;

  const isProfit = currentPrice >= averageCost;
  const percentDiff = averageCost > 0
    ? ((currentPrice - averageCost) / averageCost) * 100
    : 0;

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-AU', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);
  };

  return (
    <div className="space-y-3">
      {/* Visual bar */}
      <div className="relative h-3 bg-muted rounded-full overflow-hidden">
        {/* Fill to current price */}
        <div
          className={cn(
            'absolute h-full rounded-full transition-all',
            isProfit ? 'bg-green-500' : 'bg-red-500'
          )}
          style={{ width: `${currentPercent}%` }}
        />
        {/* Average cost marker */}
        <div
          className="absolute top-0 h-full w-0.5 bg-foreground/60"
          style={{ left: `${avgPercent}%` }}
        />
      </div>

      {/* Labels */}
      <div className="flex justify-between text-sm">
        <div>
          <span className="text-muted-foreground">Current: </span>
          <span className={cn('font-medium', isProfit ? 'text-green-600' : 'text-red-600')}>
            {formatPrice(currentPrice)}
          </span>
        </div>
        <div>
          <span className="text-muted-foreground">Avg buy: </span>
          <span className="font-medium">{formatPrice(averageCost)}</span>
        </div>
      </div>

      {/* Percentage difference */}
      <div className="text-center">
        <span
          className={cn(
            'text-sm font-medium',
            isProfit ? 'text-green-600' : 'text-red-600'
          )}
        >
          {isProfit ? '+' : ''}{percentDiff.toFixed(2)}%
        </span>
      </div>
    </div>
  );
}
