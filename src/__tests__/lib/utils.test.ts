import {
  formatCurrency,
  formatPercentage,
  formatNumber,
  formatDate,
  getFinancialYear,
  qualifiesForCGTDiscount,
  calculateCGT,
  toDecimal,
} from '@/lib/utils';

describe('formatCurrency', () => {
  it('formats AUD currency by default', () => {
    expect(formatCurrency(1000)).toBe('$1,000.00');
  });

  it('formats negative amounts', () => {
    expect(formatCurrency(-500)).toBe('-$500.00');
  });

  it('formats decimal amounts', () => {
    expect(formatCurrency(1234.56)).toBe('$1,234.56');
  });

  it('handles zero', () => {
    expect(formatCurrency(0)).toBe('$0.00');
  });

  it('supports different currencies', () => {
    const result = formatCurrency(1000, 'USD', 'en-US');
    expect(result).toContain('1,000.00');
  });
});

describe('formatPercentage', () => {
  it('formats positive percentages with + sign', () => {
    expect(formatPercentage(10.5)).toBe('+10.50%');
  });

  it('formats negative percentages', () => {
    expect(formatPercentage(-5.25)).toBe('-5.25%');
  });

  it('formats zero as positive', () => {
    expect(formatPercentage(0)).toBe('+0.00%');
  });

  it('respects decimal places parameter', () => {
    expect(formatPercentage(10.5555, 1)).toBe('+10.6%');
    expect(formatPercentage(10.5555, 3)).toBe('+10.556%');
  });
});

describe('formatNumber', () => {
  it('formats numbers with commas and decimals', () => {
    expect(formatNumber(1234567.89)).toBe('1,234,567.89');
  });

  it('respects decimal places parameter', () => {
    expect(formatNumber(1234.5, 0)).toBe('1,235');
    expect(formatNumber(1234.5678, 3)).toBe('1,234.568');
  });
});

describe('formatDate', () => {
  it('formats date in short format by default', () => {
    const date = new Date('2024-03-15');
    const result = formatDate(date);
    expect(result).toMatch(/15\/03\/2024/);
  });

  it('formats date in long format', () => {
    const date = new Date('2024-03-15');
    const result = formatDate(date, 'long');
    expect(result).toContain('March');
    expect(result).toContain('2024');
  });

  it('accepts string dates', () => {
    const result = formatDate('2024-03-15');
    expect(result).toMatch(/15\/03\/2024/);
  });
});

describe('getFinancialYear', () => {
  it('returns correct FY for dates in second half of year (July onwards)', () => {
    expect(getFinancialYear(new Date('2024-07-01'))).toBe('2024-25');
    expect(getFinancialYear(new Date('2024-12-31'))).toBe('2024-25');
  });

  it('returns correct FY for dates in first half of year (before July)', () => {
    expect(getFinancialYear(new Date('2024-01-01'))).toBe('2023-24');
    expect(getFinancialYear(new Date('2024-06-30'))).toBe('2023-24');
  });

  it('handles financial year boundary correctly', () => {
    // June 30 is last day of FY 2023-24
    expect(getFinancialYear(new Date('2024-06-30'))).toBe('2023-24');
    // July 1 is first day of FY 2024-25
    expect(getFinancialYear(new Date('2024-07-01'))).toBe('2024-25');
  });
});

describe('qualifiesForCGTDiscount', () => {
  it('returns true for holdings over 12 months', () => {
    const acquired = new Date('2023-01-01');
    const sold = new Date('2024-01-02');
    expect(qualifiesForCGTDiscount(acquired, sold)).toBe(true);
  });

  it('returns false for holdings exactly 12 months', () => {
    const acquired = new Date('2023-01-01');
    const sold = new Date('2024-01-01');
    expect(qualifiesForCGTDiscount(acquired, sold)).toBe(false);
  });

  it('returns false for holdings under 12 months', () => {
    const acquired = new Date('2023-06-01');
    const sold = new Date('2024-01-01');
    expect(qualifiesForCGTDiscount(acquired, sold)).toBe(false);
  });
});

describe('calculateCGT', () => {
  describe('capital gains', () => {
    it('calculates gain without discount for companies', () => {
      const result = calculateCGT(15000, 10000, true, 'COMPANY');
      expect(result.capitalGain).toBe(5000);
      expect(result.discountAmount).toBe(0);
      expect(result.taxableGain).toBe(5000);
    });

    it('applies 50% discount for individuals with eligible holdings', () => {
      const result = calculateCGT(15000, 10000, true, 'PERSONAL');
      expect(result.capitalGain).toBe(5000);
      expect(result.discountAmount).toBe(2500);
      expect(result.taxableGain).toBe(2500);
    });

    it('applies 50% discount for trusts with eligible holdings', () => {
      const result = calculateCGT(15000, 10000, true, 'TRUST');
      expect(result.capitalGain).toBe(5000);
      expect(result.discountAmount).toBe(2500);
      expect(result.taxableGain).toBe(2500);
    });

    it('does not apply discount when not eligible', () => {
      const result = calculateCGT(15000, 10000, false, 'PERSONAL');
      expect(result.capitalGain).toBe(5000);
      expect(result.discountAmount).toBe(0);
      expect(result.taxableGain).toBe(5000);
    });
  });

  describe('capital losses', () => {
    it('does not discount capital losses', () => {
      const result = calculateCGT(8000, 10000, true, 'PERSONAL');
      expect(result.capitalGain).toBe(-2000);
      expect(result.discountAmount).toBe(0);
      expect(result.taxableGain).toBe(-2000);
    });

    it('handles break-even correctly', () => {
      const result = calculateCGT(10000, 10000, true, 'PERSONAL');
      expect(result.capitalGain).toBe(0);
      expect(result.discountAmount).toBe(0);
      expect(result.taxableGain).toBe(0);
    });
  });
});

describe('toDecimal', () => {
  it('returns number as-is', () => {
    expect(toDecimal(123.45)).toBe(123.45);
  });

  it('parses string to number', () => {
    expect(toDecimal('123.45')).toBe(123.45);
  });

  it('handles integer strings', () => {
    expect(toDecimal('100')).toBe(100);
  });
});
