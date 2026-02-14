'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { formatCurrency, formatDate } from '@/lib/utils';

interface PerformanceMetric {
  percentPA: number;
  amount: number;
}

interface AssetPerformanceSummaryProps {
  totalReturn: PerformanceMetric;
  capitalGain: PerformanceMetric;
  dividends: PerformanceMetric;
  firstPurchaseDate: Date | null;
  currency: string;
}

function MetricCard({
  label,
  percentPA,
  amount,
  currency,
}: {
  label: string;
  percentPA: number;
  amount: number;
  currency: string;
}) {
  const isPositive = amount >= 0;

  return (
    <div className="text-center p-4 border rounded-lg">
      <p className="text-sm text-muted-foreground mb-2">{label}</p>
      <p
        className={cn(
          'text-2xl font-bold mb-1',
          isPositive ? 'text-green-600' : 'text-red-600'
        )}
      >
        {isPositive ? '+' : ''}{percentPA.toFixed(2)}%
      </p>
      <p className="text-sm text-muted-foreground">p.a.</p>
      <p
        className={cn(
          'text-lg font-semibold mt-2',
          isPositive ? 'text-green-600' : 'text-red-600'
        )}
      >
        {isPositive ? '+' : ''}{formatCurrency(amount, currency)}
      </p>
    </div>
  );
}

export function AssetPerformanceSummary({
  totalReturn,
  capitalGain,
  dividends,
  firstPurchaseDate,
  currency,
}: AssetPerformanceSummaryProps) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg">Performance</CardTitle>
        <p className="text-sm text-muted-foreground">
          Per annum{' '}
          {firstPurchaseDate && (
            <>| Since first purchase ({formatDate(firstPurchaseDate)})</>
          )}
        </p>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-3 gap-4">
          <MetricCard
            label="Total Return"
            percentPA={totalReturn.percentPA}
            amount={totalReturn.amount}
            currency={currency}
          />
          <MetricCard
            label="Capital Gain"
            percentPA={capitalGain.percentPA}
            amount={capitalGain.amount}
            currency={currency}
          />
          <MetricCard
            label="Dividends"
            percentPA={dividends.percentPA}
            amount={dividends.amount}
            currency={currency}
          />
        </div>
      </CardContent>
    </Card>
  );
}
