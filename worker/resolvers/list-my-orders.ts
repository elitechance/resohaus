import type { ResolverContext } from '../lib/types';
import { requireAuth } from '../lib/auth/require';
import { decorateOrder, DbOrderRow } from '../lib/orders/load-order';

export default async function listMyOrders(
  _parent: unknown,
  _args: Record<string, never>,
  ctx: ResolverContext,
) {
  const auth = requireAuth(ctx);
  // Find the customers row for this user (created on first paid order)
  const customer = await ctx.db
    .prepare(`SELECT id FROM customers WHERE tenant_id = ? AND user_id = ?`)
    .bind(auth.tenantId, auth.userId)
    .first<{ id: string }>();
  if (!customer) return [];

  const rows = await ctx.db
    .prepare(
      `SELECT * FROM orders WHERE tenant_id = ? AND customer_id = ? ORDER BY created_at DESC`,
    )
    .bind(auth.tenantId, customer.id)
    .all<DbOrderRow>();

  return Promise.all((rows.results ?? []).map((r) => decorateOrder(ctx.db, r)));
}
