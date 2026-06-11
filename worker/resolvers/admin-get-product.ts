import type { ResolverContext, DbProductRow } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';
import { decorateProducts } from '../lib/catalog/load-product';

export default async function adminGetProduct(
  _parent: unknown,
  args: { id: string },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);
  const row = await ctx.db
    .prepare(`SELECT * FROM products WHERE id = ? AND tenant_id = ?`)
    .bind(args.id, auth.tenantId)
    .first<DbProductRow>();
  if (!row) return null;
  const [decorated] = await decorateProducts(ctx.db, [row]);
  return decorated;
}
