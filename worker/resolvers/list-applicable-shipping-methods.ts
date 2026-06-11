import type { ResolverContext } from '../lib/types';
import { resolveTenantId } from '../lib/auth/tenant';
import { applicableMethods } from '../lib/shipping/select';

export default async function listApplicableShippingMethods(
  _parent: unknown,
  args: { sessionToken: string },
  ctx: ResolverContext,
) {
  const tenantId = resolveTenantId(ctx);
  const cart = await ctx.db
    .prepare(`SELECT subtotal_cents FROM carts WHERE session_token = ?`)
    .bind(args.sessionToken)
    .first<{ subtotal_cents: number }>();
  const subtotal = cart?.subtotal_cents ?? 0;

  const rows = await ctx.db
    .prepare(`SELECT id, name, price_cents, conditions_json, is_active FROM shipping_methods WHERE tenant_id = ?`)
    .bind(tenantId)
    .all<{ id: string; name: string; price_cents: number; conditions_json: string | null; is_active: number }>();

  const methods = applicableMethods(rows.results ?? [], { subtotal_cents: subtotal, country: 'PH' });
  return methods.map((m) => ({
    id: m.id,
    name: m.name,
    priceCents: m.price_cents,
    conditions: m.conditions_json,
    isActive: m.is_active === 1,
  }));
}
