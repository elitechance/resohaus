import type { ResolverContext } from '../lib/types';
import { requireAuth } from '../lib/auth/require';
import { decorateOrder, DbOrderRow } from '../lib/orders/load-order';

export default async function getMyOrder(
  _parent: unknown,
  args: { id: string },
  ctx: ResolverContext,
) {
  const auth = requireAuth(ctx);
  const customer = await ctx.db
    .prepare(`SELECT id FROM customers WHERE tenant_id = ? AND user_id = ?`)
    .bind(auth.tenantId, auth.userId)
    .first<{ id: string }>();
  if (!customer) return null;

  const row = await ctx.db
    .prepare(`SELECT * FROM orders WHERE id = ? AND customer_id = ?`)
    .bind(args.id, customer.id)
    .first<DbOrderRow>();
  if (!row) return null;
  return decorateOrder(ctx.db, row);
}
