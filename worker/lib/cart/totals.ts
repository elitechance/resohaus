// Pure cart totals computation. No DB access.

export interface CartLineForTotals {
  unit_price_cents: number;
  qty: number;
  is_tax_exempt: boolean;
}

export interface DiscountForTotals {
  type: 'percent' | 'fixed';
  value: number;
}

export interface CartTotals {
  subtotalCents: number;
  taxCents: number;
  discountCents: number;
  totalCents: number;
}

export interface ComputeTotalsInput {
  lines: CartLineForTotals[];
  taxRateBps: number; // basis points; 1200 = 12%
  discount?: DiscountForTotals | null;
  shippingCents?: number;
}

export function computeCartTotals(input: ComputeTotalsInput): CartTotals {
  const subtotalCents = input.lines.reduce(
    (sum, l) => sum + l.unit_price_cents * l.qty,
    0,
  );

  // Discount applies to subtotal (taxable base reduces accordingly)
  let discountCents = 0;
  if (input.discount) {
    if (input.discount.type === 'percent') {
      const pct = Math.max(0, Math.min(100, input.discount.value));
      discountCents = Math.floor((subtotalCents * pct) / 100);
    } else {
      discountCents = Math.min(input.discount.value, subtotalCents);
    }
  }

  // Tax applies only to non-exempt portion of (subtotal - discount).
  // If discount is percent, allocate proportionally; if fixed, allocate proportionally too for simplicity.
  const taxableSubtotal = input.lines
    .filter((l) => !l.is_tax_exempt)
    .reduce((sum, l) => sum + l.unit_price_cents * l.qty, 0);

  // Apply discount proportionally to the taxable portion
  const discountOnTaxable =
    subtotalCents === 0 ? 0 : Math.floor((discountCents * taxableSubtotal) / subtotalCents);
  const taxableAfterDiscount = Math.max(0, taxableSubtotal - discountOnTaxable);
  const taxCents = Math.floor((taxableAfterDiscount * input.taxRateBps) / 10000);

  const shippingCents = input.shippingCents ?? 0;
  const totalCents = Math.max(0, subtotalCents - discountCents + taxCents + shippingCents);

  return { subtotalCents, taxCents, discountCents, totalCents };
}
