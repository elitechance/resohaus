import type { ResolverContext, DbProductRow } from '../lib/types';
import { resolveTenantId } from '../lib/auth/tenant';
import { decorateProducts } from '../lib/catalog/load-product';

export default async function getProduct(
  _parent: unknown,
  args: { slug: string },
  ctx: ResolverContext,
) {
  const tenantId = resolveTenantId(ctx);
  const isAdmin = ctx.auth.roles.includes('OWNER') || ctx.auth.roles.includes('STAFF');

  const row = await ctx.db
    .prepare(`SELECT * FROM products WHERE tenant_id = ? AND slug = ?`)
    .bind(tenantId, args.slug)
    .first<DbProductRow>();

  if (!row) return null;
  if (!isAdmin && row.status === 'archived') return null;

  const [decorated] = await decorateProducts(ctx.db, [row]);
  return decorated;
}
