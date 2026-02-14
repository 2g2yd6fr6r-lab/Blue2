/**
 * ASSET PERFORMANCE CALCULATIONS
 *
 * This file provides financial calculation utilities:
 * - Total return (capital + dividends)
 * - Capital gain
 * - Dividend return
 * - Annualized returns (CAGR)
 * - Parcel-based calculations
 */

// ==================== TYPES ====================

export interface ReturnMetric {
  percentPA: number;
  totalPercent: number;
  amount: number;
}

// ==================== HELPER FUNCTIONS ====================

/**
 * Calculate the number of years between two dates
 */
function yearsBetween(startDate: Date, endDate: Date): number {
  const msPerYear = 365.25 * 24 * 60 * 60 * 1000;
  return (endDate.getTime() - startDate.getTime()) / msPerYear;
}

/**
 * Calculate annualized return percentage (CAGR)
 *
 * Uses the formula: ((endValue / startValue) ^ (1/years) - 1) * 100
 *
 * For periods < 1 year, extrapolates to annual rate
 */
function annualizeReturn(totalReturnPercent: number, years: number): number {
  if (years <= 0) return 0;
  if (years < 1) {
    // For periods less than a year, extrapolate to annual
    return totalReturnPercent / years;
  }
  // Compound annual growth rate
  const totalMultiplier = 1 + totalReturnPercent / 100;
  const annualMultiplier = Math.pow(totalMultiplier, 1 / years);
  return (annualMultiplier - 1) * 100;
}

// ==================== RETURN CALCULATIONS ====================

/**
 * Calculate total return (capital gain + dividends)
 */
export function calculateTotalReturn(
  firstPurchaseDate: Date | null,
  totalCost: number,
  currentValue: number,
  totalDividends: number
): ReturnMetric {
  if (!firstPurchaseDate || totalCost <= 0) {
    return { percentPA: 0, totalPercent: 0, amount: 0 };
  }

  const totalReturn = currentValue - totalCost + totalDividends;
  const totalPercent = (totalReturn / totalCost) * 100;
  const years = yearsBetween(firstPurchaseDate, new Date());
  const percentPA = annualizeReturn(totalPercent, years);

  return {
    percentPA,
    totalPercent,
    amount: totalReturn,
  };
}

/**
 * Calculate capital gain (excluding dividends)
 */
export function calculateCapitalGain(
  firstPurchaseDate: Date | null,
  totalCost: number,
  currentValue: number
): ReturnMetric {
  if (!firstPurchaseDate || totalCost <= 0) {
    return { percentPA: 0, totalPercent: 0, amount: 0 };
  }

  const capitalGain = currentValue - totalCost;
  const totalPercent = (capitalGain / totalCost) * 100;
  const years = yearsBetween(firstPurchaseDate, new Date());
  const percentPA = annualizeReturn(totalPercent, years);

  return {
    percentPA,
    totalPercent,
    amount: capitalGain,
  };
}

/**
 * Calculate dividend return
 */
export function calculateDividendReturn(
  dividends: Array<{ date: Date; amount: number }>,
  totalCost: number,
  firstPurchaseDate: Date | null
): ReturnMetric {
  if (!firstPurchaseDate || totalCost <= 0) {
    return { percentPA: 0, totalPercent: 0, amount: 0 };
  }

  const totalDividends = dividends.reduce((sum, d) => sum + d.amount, 0);
  const totalPercent = (totalDividends / totalCost) * 100;
  const years = yearsBetween(firstPurchaseDate, new Date());
  const percentPA = annualizeReturn(totalPercent, years);

  return {
    percentPA,
    totalPercent,
    amount: totalDividends,
  };
}

// ==================== PARCEL CALCULATIONS ====================

/**
 * Calculate average cost per share from parcels
 */
export function calculateAverageCost(
  parcels: Array<{ quantity: number; costBase: number }>
): number {
  const totalQuantity = parcels.reduce((sum, p) => sum + p.quantity, 0);
  const totalCost = parcels.reduce((sum, p) => sum + p.costBase, 0);

  if (totalQuantity <= 0) return 0;
  return totalCost / totalQuantity;
}

/**
 * Calculate total cost base from parcels
 */
export function calculateTotalCostBase(
  parcels: Array<{ costBase: number }>
): number {
  return parcels.reduce((sum, p) => sum + p.costBase, 0);
}

/**
 * Calculate total quantity from parcels
 */
export function calculateTotalQuantity(
  parcels: Array<{ quantity: number }>
): number {
  return parcels.reduce((sum, p) => sum + p.quantity, 0);
}

/**
 * Get the earliest purchase date from parcels
 */
export function getFirstPurchaseDate(
  parcels: Array<{ acquiredDate: Date }>
): Date | null {
  if (parcels.length === 0) return null;

  const sorted = [...parcels].sort(
    (a, b) => new Date(a.acquiredDate).getTime() - new Date(b.acquiredDate).getTime()
  );

  return new Date(sorted[0].acquiredDate);
}
