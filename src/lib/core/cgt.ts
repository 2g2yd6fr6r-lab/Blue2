/**
 * CGT REPORTING AND ANALYSIS
 *
 * This file provides CGT reporting functions for:
 * - Summary by financial year
 * - Detailed CGT events
 * - Unrealized gains with discount eligibility
 *
 * Uses Australian financial year (July 1 - June 30)
 */

import prisma from '../prisma';
import { getFinancialYear } from './cgt-utils';

// ==================== TYPES ====================

export interface CGTSummary {
  financialYear: string;
  totalGains: number;
  totalLosses: number;
  netGain: number;
  discountAmount: number;
  taxableGain: number;
  eventCount: number;
}

// ==================== CGT SUMMARY BY YEAR ====================

export async function getCGTSummaryByYear(
  entityIds: string[],
  financialYear?: string
): Promise<CGTSummary[]> {
  const events = await prisma.cGTEvent.findMany({
    where: {
      entityId: { in: entityIds },
      ...(financialYear && { financialYear }),
    },
    orderBy: { financialYear: 'desc' },
  });

  // Group by financial year
  const byYear = new Map<string, {
    gains: number;
    losses: number;
    discounts: number;
    count: number;
  }>();

  for (const event of events) {
    const gain = Number(event.capitalGain);
    const discount = Number(event.discountAmount);

    let yearData = byYear.get(event.financialYear);
    if (!yearData) {
      yearData = { gains: 0, losses: 0, discounts: 0, count: 0 };
      byYear.set(event.financialYear, yearData);
    }

    if (gain >= 0) {
      yearData.gains += gain;
    } else {
      yearData.losses += Math.abs(gain);
    }
    yearData.discounts += discount;
    yearData.count += 1;
  }

  return Array.from(byYear.entries()).map(([year, data]) => ({
    financialYear: year,
    totalGains: data.gains,
    totalLosses: data.losses,
    netGain: data.gains - data.losses,
    discountAmount: data.discounts,
    taxableGain: Math.max(0, data.gains - data.losses - data.discounts),
    eventCount: data.count,
  }));
}

// ==================== CGT EVENTS BY YEAR ====================

export async function getCGTEventsByYear(entityIds: string[], financialYear: string) {
  return prisma.cGTEvent.findMany({
    where: {
      entityId: { in: entityIds },
      financialYear,
    },
    include: {
      entity: true,
      asset: true,
      transaction: true,
    },
    orderBy: { eventDate: 'desc' },
  });
}

// ==================== UNREALIZED GAINS ====================

export async function getUnrealizedGains(entityIds: string[]) {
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
      parcels: {
        where: { remainingQuantity: { gt: 0 } },
        orderBy: { acquiredDate: 'asc' },
      },
    },
  });

  return positions.map((position) => {
    // Use latest price or fall back to average cost
    const currentPrice = position.asset.priceHistory[0]?.price
      ? Number(position.asset.priceHistory[0].price)
      : Number(position.averageCost);

    const quantity = Number(position.quantity);

    // Calculate total cost from remaining parcels
    const totalCost = position.parcels.reduce((sum, p) => {
      const parcelRemaining = Number(p.remainingQuantity);
      const parcelCostPerUnit = Number(p.costBase) / Number(p.quantity);
      return sum + parcelRemaining * parcelCostPerUnit;
    }, 0);

    const marketValue = quantity * currentPrice;
    const unrealizedGain = marketValue - totalCost;

    // Check discount eligibility for each parcel (held > 365 days)
    const now = new Date();
    const discountEligibleValue = position.parcels.reduce((sum, p) => {
      const parcelRemaining = Number(p.remainingQuantity);
      const parcelCostPerUnit = Number(p.costBase) / Number(p.quantity);
      const heldDays = (now.getTime() - new Date(p.acquiredDate).getTime()) / (1000 * 60 * 60 * 24);

      if (heldDays > 365) {
        const parcelValue = parcelRemaining * currentPrice;
        const parcelCost = parcelRemaining * parcelCostPerUnit;
        const gain = parcelValue - parcelCost;
        if (gain > 0) {
          return sum + gain;
        }
      }
      return sum;
    }, 0);

    return {
      position,
      entity: position.entity,
      asset: position.asset,
      quantity,
      costBase: totalCost,
      marketValue,
      unrealizedGain,
      discountEligibleGain: discountEligibleValue,
      parcels: position.parcels.map((p) => ({
        ...p,
        quantity: Number(p.quantity),
        remainingQuantity: Number(p.remainingQuantity),
        costBase: Number(p.costBase),
        heldDays: Math.floor(
          (now.getTime() - new Date(p.acquiredDate).getTime()) / (1000 * 60 * 60 * 24)
        ),
        discountEligible:
          (now.getTime() - new Date(p.acquiredDate).getTime()) / (1000 * 60 * 60 * 24) > 365,
      })),
    };
  });
}

// ==================== FINANCIAL YEAR HELPERS ====================

export function getCurrentFinancialYear(): string {
  return getFinancialYear(new Date());
}

export function getFinancialYearRange(financialYear: string): { start: Date; end: Date } {
  const [startYear] = financialYear.split('-').map(Number);
  const fullStartYear = startYear < 100 ? 2000 + startYear : startYear;

  return {
    start: new Date(fullStartYear, 6, 1), // July 1
    end: new Date(fullStartYear + 1, 5, 30), // June 30
  };
}
