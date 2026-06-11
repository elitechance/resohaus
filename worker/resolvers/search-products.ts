import type { ResolverContext, DbProductRow } from '../lib/types';
import { resolveTenantId } from '../lib/auth/tenant';
import { decorateProducts } from '../lib/catalog/load-product';

// Public catalog search — always restricted to status='active'. Admins who
// need to find drafts/archived products use the admin product list with the
// status filter, not this endpoint.
export default async function searchProducts(
  _parent: unknown,
  args: { query: string },
  ctx: ResolverContext,
) {
  const tenantId = resolveTenantId(ctx);
  const q = `%${args.query.trim()}%`;

  if (q === '%%') return [];

  const sql = `SELECT * FROM products
               WHERE tenant_id = ?
                 AND status = 'active'
                 AND (name LIKE ? OR description LIKE ?)
               ORDER BY name`;

  const { results } = await ctx.db
    .prepare(sql)
    .bind(tenantId, q, q)
    .all<DbProductRow>();
  return decorateProducts(ctx.db, results ?? []);
}
