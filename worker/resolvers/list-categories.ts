import type { ResolverContext, DbCategoryRow } from '../lib/types';
import { resolveTenantId } from '../lib/auth/tenant';
import { mapCategory } from '../lib/catalog/map-rows';

export default async function listCategories(
  _parent: unknown,
  _args: Record<string, never>,
  ctx: ResolverContext,
) {
  const { results } = await ctx.db
    .prepare(`SELECT * FROM product_categories WHERE tenant_id = ? ORDER BY sort_order, name`)
    .bind(resolveTenantId(ctx))
    .all<DbCategoryRow>();
  return (results ?? []).map(mapCategory);
}
