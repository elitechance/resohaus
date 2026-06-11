// Pure shipping-method selection. No DB access.

export interface ShippingConditions {
  country?: string;
  min_subtotal_cents?: number;
}

export interface ShippingMethodCandidate {
  id: string;
  name: string;
  price_cents: number;
  conditions_json: string | null;
  is_active: number;
}

export function isApplicable(
  m: ShippingMethodCandidate,
  cart: { subtotal_cents: number; country?: string },
): boolean {
  if (m.is_active !== 1) return false;
  let conds: ShippingConditions = {};
  if (m.conditions_json) {
    try { conds = JSON.parse(m.conditions_json); } catch { return false; }
  }
  if (conds.country && cart.country && conds.country !== cart.country) return false;
  if (conds.min_subtotal_cents && cart.subtotal_cents < conds.min_subtotal_cents) return false;
  return true;
}

export function applicableMethods(
  methods: ShippingMethodCandidate[],
  cart: { subtotal_cents: number; country?: string },
): ShippingMethodCandidate[] {
  return methods.filter((m) => isApplicable(m, cart));
}
