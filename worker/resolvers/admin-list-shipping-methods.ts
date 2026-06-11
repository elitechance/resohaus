import type { ResolverContext } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';

export default async function adminListShippingMethods(
  _parent: unknown,
  _args: Record<string, never>,
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);
  const rows = await ctx.db
    .prepare(`SELECT id, name, price_cents, conditions_json, is_active FROM shipping_methods WHERE tenant_id = ? ORDER BY price_cents`)
    .bind(auth.tenantId)
    .all<{ id: string; name: string; price_cents: number; conditions_json: string | null; is_active: number }>();
  return (rows.results ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    priceCents: r.price_cents,
    conditions: r.conditions_json,
    isActive: r.is_active === 1,
  }));
}
