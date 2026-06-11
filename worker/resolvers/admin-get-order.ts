import type { ResolverContext } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';
import { decorateOrder, DbOrderRow } from '../lib/orders/load-order';

export default async function adminGetOrder(
  _parent: unknown,
  args: { id: string },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);
  const row = await ctx.db
    .prepare(`SELECT * FROM orders WHERE id = ? AND tenant_id = ?`)
    .bind(args.id, auth.tenantId)
    .first<DbOrderRow>();
  if (!row) return null;
  return decorateOrder(ctx.db, row);
}
