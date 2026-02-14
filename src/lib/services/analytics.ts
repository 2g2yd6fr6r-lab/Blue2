/**
 * PORTFOLIO ANALYTICS
 *
 * This file provides analytics and reporting functions:
 * - Asset allocation breakdown
 * - Entity performance metrics
 * - Top holdings
 * - Transaction summaries
 * - Dividend history
 */

import prisma from '../prisma';
import { AssetType } from '@prisma/client';

// ==================== TYPES ====================

export interface PortfolioPerformance {
  date: string;
  value: number;
  cost: number;
}

export interface AssetAllocationData {
  type: AssetType;
  label: string;
  value: number;
  percentage: number;
  count: number;
}

export interface EntityPerformance {
  entityId: string;
  entityName: string;
  entityType: string;
  totalValue: number;
  totalCost: number;
  gain: number;
  gainPercentage: number;
  positionCount: number;
}

// ==================== CONSTANTS ====================

const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  EQUITY: 'Equities',
  BOND: 'Bonds',
  PROPERTY: 'Property',
  CASH: 'Cash',
  LOAN: 'Loans',
  PRIVATE_EQUITY: 'Private Equity',
  OTHER: 'Other',
};

// ==================== ASSET ALLOCATION ====================

export async function getAssetAllocation(entityIds: string[]): Promise<AssetAllocationData[]> {
  const positions = await prisma.position.findMany({
    where: { entityId: { in: entityIds } },
    include: {
      asset: {
        include: {
          priceHistory: {
            orderBy: { date: 'desc' },
            take: 1,
          },
        },
      },
    },
  });

  const allocationMap = new Map<AssetType, { value: number; count: number }>();
  let totalValue = 0;

  for (const position of positions) {
    const quantity = Number(position.quantity);
    const avgCost = Number(position.averageCost);
    const price = position.asset.priceHistory[0]?.price
      ? Number(position.asset.priceHistory[0].price)
      : avgCost;

    const value = quantity * price;
    totalValue += value;

    const existing = allocationMap.get(position.asset.type) || { value: 0, count: 0 };
    allocationMap.set(position.asset.type, {
      value: existing.value + value,
      count: existing.count + 1,
    });
  }

  return Array.from(allocationMap.entries())
    .map(([type, data]) => ({
      type,
      label: ASSET_TYPE_LABELS[type],
      value: data.value,
      percentage: totalValue > 0 ? (data.value / totalValue) * 100 : 0,
      count: data.count,
    }))
    .sort((a, b) => b.value - a.value);
}

// ==================== ENTITY PERFORMANCE ====================

export async function getEntityPerformance(entityIds: string[]): Promise<EntityPerformance[]> {
  const entities = await prisma.entity.findMany({
    where: { id: { in: entityIds } },
    include: {
      positions: {
        include: {
          asset: {
            include: {
              priceHistory: {
                orderBy: { date: 'desc' },
                take: 1,
              },
            },
          },
        },
      },
    },
  });

  return entities.map((entity) => {
    let totalValue = 0;
    let totalCost = 0;

    for (const position of entity.positions) {
      const quantity = Number(position.quantity);
      const avgCost = Number(position.averageCost);
      const price = position.asset.priceHistory[0]?.price
        ? Number(position.asset.priceHistory[0].price)
        : avgCost;

      totalValue += quantity * price;
      totalCost += quantity * avgCost;
    }

    const gain = totalValue - totalCost;

    return {
      entityId: entity.id,
      entityName: entity.name,
      entityType: entity.type,
      totalValue,
      totalCost,
      gain,
      gainPercentage: totalCost > 0 ? (gain / totalCost) * 100 : 0,
      positionCount: entity.positions.length,
    };
  }).sort((a, b) => b.totalValue - a.totalValue);
}

// ==================== TOP HOLDINGS ====================

export async function getTopHoldings(entityIds: string[], limit: number = 10) {
  const positions = await prisma.position.findMany({
    where: { entityId: { in: entityIds } },
    include: {
      asset: {
        include: {
          priceHistory: {
            orderBy: { date: 'desc' },
            take: 1,
          },
        },
      },
      entity: true,
    },
  });

  const holdingsWithValue = positions.map((position) => {
    const quantity = Number(position.quantity);
    const avgCost = Number(position.averageCost);
    const price = position.asset.priceHistory[0]?.price
      ? Number(position.asset.priceHistory[0].price)
      : avgCost;

    const value = quantity * price;
    const cost = quantity * avgCost;

    return {
      position,
      asset: position.asset,
      entity: position.entity,
      quantity,
      avgCost,
      currentPrice: price,
      value,
      cost,
      gain: value - cost,
      gainPercentage: cost > 0 ? ((value - cost) / cost) * 100 : 0,
    };
  });

  return holdingsWithValue
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}

// ==================== TRANSACTION SUMMARY ====================

export async function getTransactionSummary(entityIds: string[], days: number = 30) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const transactions = await prisma.transaction.findMany({
    where: {
      entityId: { in: entityIds },
      date: { gte: startDate },
    },
    include: {
      asset: true,
      entity: true,
    },
    orderBy: { date: 'desc' },
  });

  const summary = {
    totalBuys: 0,
    totalSells: 0,
    totalDividends: 0,
    totalInterest: 0,
    buyCount: 0,
    sellCount: 0,
    dividendCount: 0,
    interestCount: 0,
  };

  for (const tx of transactions) {
    const value = Number(tx.quantity) * Number(tx.price);

    switch (tx.type) {
      case 'BUY':
        summary.totalBuys += value;
        summary.buyCount++;
        break;
      case 'SELL':
        summary.totalSells += value;
        summary.sellCount++;
        break;
      case 'DIVIDEND':
        summary.totalDividends += value;
        summary.dividendCount++;
        break;
      case 'INTEREST':
        summary.totalInterest += value;
        summary.interestCount++;
        break;
    }
  }

  return {
    ...summary,
    transactions,
    period: `Last ${days} days`,
  };
}

// ==================== DIVIDEND HISTORY ====================

export async function getDividendHistory(entityIds: string[]) {
  const dividends = await prisma.transaction.findMany({
    where: {
      entityId: { in: entityIds },
      type: 'DIVIDEND',
    },
    include: {
      asset: true,
      entity: true,
    },
    orderBy: { date: 'desc' },
  });

  // Group by financial year
  const byYear = new Map<string, number>();

  for (const div of dividends) {
    const date = new Date(div.date);
    const year = date.getMonth() >= 6
      ? `${date.getFullYear()}-${(date.getFullYear() + 1).toString().slice(-2)}`
      : `${date.getFullYear() - 1}-${date.getFullYear().toString().slice(-2)}`;

    const value = Number(div.quantity) * Number(div.price);
    byYear.set(year, (byYear.get(year) || 0) + value);
  }

  return {
    total: dividends.reduce((sum, d) => sum + Number(d.quantity) * Number(d.price), 0),
    byYear: Array.from(byYear.entries())
      .map(([year, amount]) => ({ year, amount }))
      .sort((a, b) => b.year.localeCompare(a.year)),
    recentDividends: dividends.slice(0, 20),
  };
}
