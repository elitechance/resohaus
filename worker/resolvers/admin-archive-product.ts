import type { ResolverContext, DbProductRow } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';
import { decorateProducts } from '../lib/catalog/load-product';

export default async function adminArchiveProduct(
  _parent: unknown,
  args: { id: string },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);
  const now = new Date().toISOString();
  const result = await ctx.db
    .prepare(
      `UPDATE products SET status = 'archived', updated_at = ? WHERE id = ? AND tenant_id = ?`,
    )
    .bind(now, args.id, auth.tenantId)
    .run();
  if (!result.success || (result.meta.changes ?? 0) === 0) {
    throw new Error('Product not found');
  }
  const row = await ctx.db
    .prepare(`SELECT * FROM products WHERE id = ?`)
    .bind(args.id)
    .first<DbProductRow>();
  const [decorated] = await decorateProducts(ctx.db, [row!]);
  return decorated;
}
