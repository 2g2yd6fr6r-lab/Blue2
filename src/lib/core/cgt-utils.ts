/**
 * CORE CGT UTILITY FUNCTIONS
 *
 * These functions implement Australian Capital Gains Tax rules.
 * DO NOT MODIFY without understanding ATO requirements.
 *
 * @see https://www.ato.gov.au/individuals-and-families/investments-and-assets/capital-gains-tax
 */

/**
 * Get Australian financial year string from a date
 *
 * Australian FY runs July 1 to June 30
 * - July onwards = current year to next year
 * - Before July = previous year to current year
 *
 * @example
 * getFinancialYear(new Date('2024-07-15')) // Returns "2024-25"
 * getFinancialYear(new Date('2024-03-15')) // Returns "2023-24"
 */
export function getFinancialYear(date: Date): string {
  const month = date.getMonth(); // 0-indexed (0 = Jan, 6 = Jul)
  const year = date.getFullYear();

  // Month >= 6 means July or later (start of new FY)
  if (month >= 6) {
    return `${year}-${(year + 1).toString().slice(-2)}`;
  }
  return `${year - 1}-${year.toString().slice(-2)}`;
}

/**
 * Check if a holding qualifies for CGT discount (held > 12 months)
 *
 * ATO Rule: Assets held for more than 12 months qualify for 50% CGT discount
 * (for individuals and trusts, not companies)
 *
 * @param acquiredDate - Date the asset was purchased
 * @param soldDate - Date the asset was sold
 * @returns true if held > 365 days
 */
export function qualifiesForCGTDiscount(acquiredDate: Date, soldDate: Date): boolean {
  const oneYearInMs = 365 * 24 * 60 * 60 * 1000;
  return soldDate.getTime() - acquiredDate.getTime() > oneYearInMs;
}

/**
 * Calculate CGT with optional 50% discount
 *
 * Rules implemented:
 * 1. Capital losses are NOT discounted
 * 2. Companies NEVER get CGT discount
 * 3. Individuals and Trusts get 50% discount if held > 12 months
 *
 * @param proceeds - Sale proceeds (price * quantity - fees)
 * @param costBase - Original cost base
 * @param discountEligible - Whether held > 12 months
 * @param entityType - TRUST, COMPANY, or PERSONAL
 */
export function calculateCGT(
  proceeds: number,
  costBase: number,
  discountEligible: boolean,
  entityType: 'TRUST' | 'COMPANY' | 'PERSONAL'
): { capitalGain: number; discountAmount: number; taxableGain: number } {
  const capitalGain = proceeds - costBase;

  // Losses are not discounted
  if (capitalGain <= 0) {
    return { capitalGain, discountAmount: 0, taxableGain: capitalGain };
  }

  // Companies don't get CGT discount
  if (entityType === 'COMPANY' || !discountEligible) {
    return { capitalGain, discountAmount: 0, taxableGain: capitalGain };
  }

  // 50% discount for individuals and trusts
  const discountAmount = capitalGain * 0.5;
  return {
    capitalGain,
    discountAmount,
    taxableGain: capitalGain - discountAmount,
  };
}
