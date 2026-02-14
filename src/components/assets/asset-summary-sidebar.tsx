'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PriceComparisonBar } from './price-comparison-bar';
import { formatCurrency, formatDate } from '@/lib/utils';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useState } from 'react';

interface CGTParcel {
  id: string;
  acquiredDate: Date;
  quantity: number;
  costBase: number;
  remainingQuantity: number;
}

interface AssetSummarySidebarProps {
  currentPrice: number;
  quantity: number;
  costBase: number;
  avgCost: number;
  marketValue: number;
  currency: string;
  parcels: CGTParcel[];
}

export function AssetSummarySidebar({
  currentPrice,
  quantity,
  costBase,
  avgCost,
  marketValue,
  currency,
  parcels,
}: AssetSummarySidebarProps) {
  const [parcelsExpanded, setParcelsExpanded] = useState(true);

  const formatPrice = (price: number, compact = false) => {
    if (compact && Math.abs(price) >= 1000) {
      return new Intl.NumberFormat('en-AU', {
        style: 'currency',
        currency,
        notation: 'compact',
        maximumFractionDigits: 1,
      }).format(price);
    }
    return formatCurrency(price, currency);
  };

  return (
    <div className="space-y-4">
      {/* Current Value Card */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Current Value
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-bold mb-4">{formatCurrency(marketValue, currency)}</p>
          <div className="flex items-center text-sm text-muted-foreground gap-2">
            <span>{formatCurrency(currentPrice, currency)}</span>
            <span>×</span>
            <span>{quantity.toLocaleString()}</span>
            <span>=</span>
            <span className="font-medium text-foreground">
              {formatPrice(marketValue, true)}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Price Comparison */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Price Comparison
          </CardTitle>
        </CardHeader>
        <CardContent>
          <PriceComparisonBar
            currentPrice={currentPrice}
            averageCost={avgCost}
            currency={currency}
          />
        </CardContent>
      </Card>

      {/* Position Details */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Position Details
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex justify-between">
            <span className="text-sm text-muted-foreground">Quantity</span>
            <span className="font-medium">{quantity.toLocaleString()}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-sm text-muted-foreground">Cost base</span>
            <span className="font-medium">{formatCurrency(costBase, currency)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-sm text-muted-foreground">Cost/share</span>
            <span className="font-medium">{formatCurrency(avgCost, currency)}</span>
          </div>
        </CardContent>
      </Card>

      {/* CGT Parcels */}
      {parcels.length > 0 && (
        <Card>
          <CardHeader
            className="pb-2 cursor-pointer"
            onClick={() => setParcelsExpanded(!parcelsExpanded)}
          >
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                CGT Parcels ({parcels.length})
              </CardTitle>
              {parcelsExpanded ? (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              )}
            </div>
          </CardHeader>
          {parcelsExpanded && (
            <CardContent className="space-y-3">
              {parcels.map((parcel) => {
                const costPerShare = parcel.quantity > 0 ? parcel.costBase / parcel.quantity : 0;
                return (
                  <div
                    key={parcel.id}
                    className="text-sm border-b pb-2 last:border-0 last:pb-0"
                  >
                    <div className="flex justify-between mb-1">
                      <span className="text-muted-foreground">
                        {formatDate(parcel.acquiredDate)}
                      </span>
                      <span className="font-medium">
                        {parcel.remainingQuantity.toLocaleString()} units
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>@ {formatCurrency(costPerShare, currency)}</span>
                      <span>Cost: {formatCurrency(parcel.costBase, currency)}</span>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          )}
        </Card>
      )}
    </div>
  );
}
