import { formatVND, formatCompactVND } from '../src/shared/utils/currency';

describe('currency utils', () => {
  it('formats positive integers to VND correctly', () => {
    const formatted = formatVND(50000);
    // Vietnamese locale formats with . or space separator and ₫ symbol
    expect(formatted).toContain('50');
    expect(formatted).toContain('000');
    expect(formatted).toContain('₫');
  });

  it('handles zero and negative amounts', () => {
    expect(formatVND(0)).toContain('0');
    expect(formatVND(-25000)).toContain('25');
  });

  it('handles non-finite numbers safely', () => {
    expect(formatVND(NaN)).toBe('0 ₫');
    expect(formatVND(Infinity)).toBe('0 ₫');
  });

  it('formats compact VND properly', () => {
    expect(formatCompactVND(1500000)).toContain('tr ₫');
    expect(formatCompactVND(50000)).toContain('k ₫');
  });
});
