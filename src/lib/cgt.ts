/**
 * BACKWARD COMPATIBILITY RE-EXPORT
 *
 * This file re-exports from the new location for backward compatibility.
 * New code should import from '@/lib/core/cgt' or '@/lib/core'.
 *
 * @deprecated Import from '@/lib/core' instead
 */

export {
  getCGTSummaryByYear,
  getCGTEventsByYear,
  getUnrealizedGains,
  getCurrentFinancialYear,
  getFinancialYearRange,
  type CGTSummary,
} from './core/cgt';
