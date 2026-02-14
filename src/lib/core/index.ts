/**
 * CORE BUSINESS LOGIC EXPORTS
 *
 * This barrel file exports all core business logic.
 * These functions implement critical Australian tax and portfolio rules.
 *
 * @see README.md for modification rules
 */

// CGT Utilities (pure functions)
export {
  getFinancialYear,
  qualifiesForCGTDiscount,
  calculateCGT,
} from './cgt-utils';

// CGT Reporting
export {
  getCGTSummaryByYear,
  getCGTEventsByYear,
  getUnrealizedGains,
  getCurrentFinancialYear,
  getFinancialYearRange,
  type CGTSummary,
} from './cgt';

// Transaction Processing
export {
  createTransaction,
  deleteTransaction,
  updateTransaction,
  canDeleteTransaction,
  getTransaction,
  getAvailableParcels,
} from './transactions';

// Holdings Management
export {
  createHolding,
  addToHolding,
  getHoldingSummary,
  type CreateHoldingInput,
  type AddToHoldingInput,
  type HoldingResult,
  type HoldingSummary,
} from './holdings';
