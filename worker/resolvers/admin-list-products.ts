import type { ResolverContext, DbProductRow } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';
import { decorateProducts } from '../lib/catalog/load-product';

export default async function adminListProducts(
  _parent: unknown,
  args: { status?: string[] | null },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);
  let sql = `SELECT * FROM products WHERE tenant_id = ?`;
  const params: unknown[] = [auth.tenantId];

  if (args.status && args.status.length > 0) {
    const placeholders = args.status.map(() => '?').join(',');
    sql += ` AND status IN (${placeholders})`;
    params.push(...args.status);
  }

  sql += ` ORDER BY created_at DESC`;

  const { results } = await ctx.db.prepare(sql).bind(...params).all<DbProductRow>();
  return decorateProducts(ctx.db, results ?? []);
}
