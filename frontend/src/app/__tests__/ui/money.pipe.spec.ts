import { MoneyPipe } from '@resohaus/ui';

describe('MoneyPipe', () => {
  let pipe: MoneyPipe;
  beforeEach(() => { pipe = new MoneyPipe(); });

  it('formats USD cents with $ prefix and 2 decimals', () => {
    expect(pipe.transform(79900, 'USD')).toBe('$799.00');
    expect(pipe.transform(0, 'USD')).toBe('$0.00');
  });

  it('formats PHP cents with ₱ prefix', () => {
    expect(pipe.transform(15000, 'PHP')).toBe('₱150.00');
  });

  it('uses USD as the default currency', () => {
    expect(pipe.transform(50000)).toBe('$500.00');
  });

  it('inserts thousand separators', () => {
    expect(pipe.transform(123456789, 'USD')).toBe('$1,234,567.89');
  });

  it('returns empty string for null / undefined / NaN', () => {
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(undefined)).toBe('');
    expect(pipe.transform(NaN)).toBe('');
  });

  it('falls back to "{CUR} {amount}" for unknown currency codes', () => {
    expect(pipe.transform(10000, 'EUR')).toBe('EUR 100.00');
  });
});
