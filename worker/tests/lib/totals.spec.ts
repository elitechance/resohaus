import { describe, it, expect } from 'vitest';
import { computeCartTotals } from '../../lib/cart/totals';

describe('computeCartTotals', () => {
  it('subtotal + 12% VAT no discount no shipping', () => {
    const t = computeCartTotals({
      lines: [{ unit_price_cents: 50000, qty: 2, is_tax_exempt: false }],
      taxRateBps: 1200,
    });
    expect(t.subtotalCents).toBe(100000);
    expect(t.taxCents).toBe(12000); // 12% of 100000
    expect(t.discountCents).toBe(0);
    expect(t.totalCents).toBe(112000);
  });

  it('percent discount applied to taxable', () => {
    const t = computeCartTotals({
      lines: [{ unit_price_cents: 100000, qty: 1, is_tax_exempt: false }],
      taxRateBps: 1200,
      discount: { type: 'percent', value: 10 },
    });
    expect(t.subtotalCents).toBe(100000);
    expect(t.discountCents).toBe(10000);
    // taxable after discount = 90000; 12% = 10800
    expect(t.taxCents).toBe(10800);
    expect(t.totalCents).toBe(100000 - 10000 + 10800);
  });

  it('fixed discount > subtotal floors at 0', () => {
    const t = computeCartTotals({
      lines: [{ unit_price_cents: 5000, qty: 1, is_tax_exempt: false }],
      taxRateBps: 1200,
      discount: { type: 'fixed', value: 99999 },
    });
    expect(t.discountCents).toBe(5000);
    expect(t.totalCents).toBe(0);
  });

  it('tax-exempt line excluded from VAT', () => {
    const t = computeCartTotals({
      lines: [
        { unit_price_cents: 100000, qty: 1, is_tax_exempt: false },
        { unit_price_cents: 50000, qty: 1, is_tax_exempt: true },
      ],
      taxRateBps: 1200,
    });
    expect(t.subtotalCents).toBe(150000);
    expect(t.taxCents).toBe(12000); // only on the non-exempt 100000
    expect(t.totalCents).toBe(162000);
  });

  it('shipping added on top of total', () => {
    const t = computeCartTotals({
      lines: [{ unit_price_cents: 50000, qty: 1, is_tax_exempt: false }],
      taxRateBps: 1200,
      shippingCents: 15000,
    });
    expect(t.totalCents).toBe(50000 + 6000 + 15000);
  });

  it('percent value > 100 still floors total at 0', () => {
    const t = computeCartTotals({
      lines: [{ unit_price_cents: 1000, qty: 1, is_tax_exempt: false }],
      taxRateBps: 1200,
      discount: { type: 'percent', value: 200 }, // capped at 100 in math
    });
    expect(t.discountCents).toBe(1000);
    expect(t.totalCents).toBe(0);
  });
});
