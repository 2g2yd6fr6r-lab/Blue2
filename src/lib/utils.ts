/**
 * SHARED UTILITIES
 *
 * This file contains general utility functions used across the application.
 * CGT-specific functions are re-exported from core for backward compatibility.
 */

import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

// ==================== RE-EXPORTS FROM CORE ====================
// These are re-exported for backward compatibility with existing imports

export {
  getFinancialYear,
  qualifiesForCGTDiscount,
  calculateCGT,
} from './core/cgt-utils';

// ==================== UI UTILITIES ====================

/**
 * Merge Tailwind CSS classes with clsx
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// ==================== FORMATTING UTILITIES ====================

/**
 * Format currency (AUD by default)
 */
export function formatCurrency(
  amount: number,
  currency: string = 'AUD',
  locale: string = 'en-AU'
): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
  }).format(amount);
}

/**
 * Format percentage with +/- sign
 */
export function formatPercentage(value: number, decimals: number = 2): string {
  return `${value >= 0 ? '+' : ''}${value.toFixed(decimals)}%`;
}

/**
 * Format number with commas
 */
export function formatNumber(value: number, decimals: number = 2): string {
  return new Intl.NumberFormat('en-AU', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/**
 * Format date for display
 */
export function formatDate(date: Date | string, format: 'short' | 'long' = 'short'): string {
  const d = typeof date === 'string' ? new Date(date) : date;

  if (format === 'long') {
    return d.toLocaleDateString('en-AU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  return d.toLocaleDateString('en-AU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

// ==================== DATA UTILITIES ====================

/**
 * Decimal conversion helper
 */
export function toDecimal(value: number | string): number {
  if (typeof value === 'string') {
    return parseFloat(value);
  }
  return value;
}
