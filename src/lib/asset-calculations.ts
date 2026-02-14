/**
 * BACKWARD COMPATIBILITY RE-EXPORT
 *
 * This file re-exports from the new location for backward compatibility.
 * New code should import from '@/lib/services/asset-calculations' or '@/lib/services'.
 *
 * @deprecated Import from '@/lib/services' instead
 */

export {
  calculateTotalReturn,
  calculateCapitalGain,
  calculateDividendReturn,
  calculateAverageCost,
  calculateTotalCostBase,
  calculateTotalQuantity,
  getFirstPurchaseDate,
  type ReturnMetric,
} from './services/asset-calculations';
