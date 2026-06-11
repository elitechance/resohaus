import type { ResolverContext } from '../lib/types';
import { requireAuth } from '../lib/auth/require';

export default async function listMyAddresses(
  _parent: unknown,
  _args: Record<string, never>,
  ctx: ResolverContext,
) {
  const auth = requireAuth(ctx);
  const customer = await ctx.db
    .prepare(`SELECT id FROM customers WHERE tenant_id = ? AND user_id = ?`)
    .bind(auth.tenantId, auth.userId)
    .first<{ id: string }>();
  if (!customer) return [];
  const rows = await ctx.db
    .prepare(`SELECT * FROM addresses WHERE customer_id = ? ORDER BY is_default DESC, created_at DESC`)
    .bind(customer.id)
    .all<{
      id: string;
      customer_id: string;
      kind: string;
      line1: string;
      line2: string | null;
      city: string;
      region: string | null;
      postal: string;
      country: string;
      is_default: number;
    }>();
  return (rows.results ?? []).map((r) => ({
    id: r.id,
    customerId: r.customer_id,
    kind: r.kind,
    line1: r.line1,
    line2: r.line2,
    city: r.city,
    region: r.region,
    postal: r.postal,
    country: r.country,
    isDefault: r.is_default === 1,
  }));
}
