/**
 * BUSINESS SERVICES EXPORTS
 *
 * This barrel file exports all business services.
 * These build on core logic to provide higher-level functionality.
 *
 * @see README.md for modification guidelines
 */

// Authentication & Authorization
export {
  authOptions,
  checkEntityAccess,
  checkEntityWriteAccess,
  getUserEntities,
  hashPassword,
  verifyPassword,
} from './auth';

// Portfolio Analytics
export {
  getAssetAllocation,
  getEntityPerformance,
  getTopHoldings,
  getTransactionSummary,
  getDividendHistory,
  type PortfolioPerformance,
  type AssetAllocationData,
  type EntityPerformance,
} from './analytics';

// Asset Calculations
export {
  calculateTotalReturn,
  calculateCapitalGain,
  calculateDividendReturn,
  calculateAverageCost,
  calculateTotalCostBase,
  calculateTotalQuantity,
  getFirstPurchaseDate,
  type ReturnMetric,
} from './asset-calculations';
