/**
 * BACKWARD COMPATIBILITY RE-EXPORT
 *
 * This file re-exports from the new location for backward compatibility.
 * New code should import from '@/lib/services/auth' or '@/lib/services'.
 *
 * @deprecated Import from '@/lib/services' instead
 */

export {
  authOptions,
  checkEntityAccess,
  checkEntityWriteAccess,
  getUserEntities,
  hashPassword,
  verifyPassword,
} from './services/auth';
