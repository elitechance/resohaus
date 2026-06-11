import type { ResolverContext, DbProductRow } from '../lib/types';
import { resolveTenantId } from '../lib/auth/tenant';
import { decorateProducts } from '../lib/catalog/load-product';

interface Args {
  categoryId?: string | null;
  status?: 'draft' | 'active' | 'archived' | null;
}

export default async function listProducts(
  _parent: unknown,
  args: Args,
  ctx: ResolverContext,
) {
  const tenantId = resolveTenantId(ctx);
  const isAdmin = ctx.auth.roles.includes('OWNER') || ctx.auth.roles.includes('STAFF');

  // Non-admin: status defaults to 'active'; admin can pass anything (or null = all)
  const effectiveStatus = isAdmin ? args.status ?? null : args.status ?? 'active';

  const params: unknown[] = [tenantId];
  let sql = `SELECT * FROM products WHERE tenant_id = ?`;
  if (effectiveStatus) {
    sql += ` AND status = ?`;
    params.push(effectiveStatus);
  }

  if (args.categoryId) {
    sql = `SELECT p.* FROM products p
           JOIN product_category_assignments pca ON pca.product_id = p.id
           WHERE p.tenant_id = ? AND pca.category_id = ?`;
    params.length = 0;
    params.push(tenantId, args.categoryId);
    if (effectiveStatus) {
      sql += ` AND p.status = ?`;
      params.push(effectiveStatus);
    }
  }

  sql += ` ORDER BY products.created_at DESC`;
  // SQLite is permissive about table prefix in ORDER BY; for the join branch the alias is `p`.
  sql = sql.replace('products.created_at', args.categoryId ? 'p.created_at' : 'products.created_at');

  const { results } = await ctx.db
    .prepare(sql)
    .bind(...params)
    .all<DbProductRow>();

  return decorateProducts(ctx.db, results ?? []);
}
