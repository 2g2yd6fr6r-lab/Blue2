/**
 * BACKWARD COMPATIBILITY RE-EXPORT
 *
 * This file re-exports from the new location for backward compatibility.
 * New code should import from '@/lib/services/analytics' or '@/lib/services'.
 *
 * @deprecated Import from '@/lib/services' instead
 */

export {
  getAssetAllocation,
  getEntityPerformance,
  getTopHoldings,
  getTransactionSummary,
  getDividendHistory,
  type PortfolioPerformance,
  type AssetAllocationData,
  type EntityPerformance,
} from './services/analytics';
