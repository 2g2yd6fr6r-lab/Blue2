/**
 * BACKWARD COMPATIBILITY RE-EXPORT
 *
 * This file re-exports from the new location for backward compatibility.
 * New code should import from '@/lib/core/transactions' or '@/lib/core'.
 *
 * @deprecated Import from '@/lib/core' instead
 */

export {
  createTransaction,
  deleteTransaction,
  updateTransaction,
  canDeleteTransaction,
  getTransaction,
  getAvailableParcels,
} from './core/transactions';
