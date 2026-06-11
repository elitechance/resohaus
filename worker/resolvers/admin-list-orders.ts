import type { ResolverContext } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';
import { decorateOrder, DbOrderRow } from '../lib/orders/load-order';

export default async function adminListOrders(
  _parent: unknown,
  args: { status?: string[] | null; q?: string | null },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);
  let sql = `SELECT o.* FROM orders o LEFT JOIN customers c ON c.id = o.customer_id WHERE o.tenant_id = ?`;
  const params: unknown[] = [auth.tenantId];

  if (args.status && args.status.length > 0) {
    const placeholders = args.status.map(() => '?').join(',');
    sql += ` AND o.status IN (${placeholders})`;
    params.push(...args.status);
  }
  if (args.q && args.q.trim()) {
    const q = `%${args.q.trim()}%`;
    sql += ` AND (o.number LIKE ? OR o.customer_email LIKE ? OR c.email LIKE ?)`;
    params.push(q, q, q);
  }
  sql += ` ORDER BY o.created_at DESC`;

  const rows = await ctx.db.prepare(sql).bind(...params).all<DbOrderRow>();
  return Promise.all((rows.results ?? []).map((r) => decorateOrder(ctx.db, r)));
}
