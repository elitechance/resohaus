import type { ResolverContext, DbImageRow } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';
import { mapImage } from '../lib/catalog/map-rows';

export default async function adminReorderProductImages(
  _parent: unknown,
  args: { productId: string; orderedIds: string[] },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);

  // Verify product belongs to tenant
  const product = await ctx.db
    .prepare(`SELECT id FROM products WHERE id = ? AND tenant_id = ?`)
    .bind(args.productId, auth.tenantId)
    .first<{ id: string }>();
  if (!product) throw new Error('Product not found');

  // Validate all ids belong to this product
  const placeholders = args.orderedIds.map(() => '?').join(',');
  const owned = await ctx.db
    .prepare(
      `SELECT id FROM product_images WHERE product_id = ? AND id IN (${placeholders})`,
    )
    .bind(args.productId, ...args.orderedIds)
    .all<{ id: string }>();
  if ((owned.results ?? []).length !== args.orderedIds.length) {
    throw new Error('One or more image ids do not belong to the product');
  }

  for (let i = 0; i < args.orderedIds.length; i++) {
    await ctx.db
      .prepare(`UPDATE product_images SET position = ? WHERE id = ?`)
      .bind(i, args.orderedIds[i])
      .run();
  }

  const { results } = await ctx.db
    .prepare(
      `SELECT pi.*, a.public_token AS token, a.r2_key AS key
       FROM product_images pi LEFT JOIN assets a ON a.id = pi.asset_id
       WHERE pi.product_id = ? ORDER BY pi.position`,
    )
    .bind(args.productId)
    .all<DbImageRow & { token: string | null; key: string | null }>();
  return (results ?? []).map(mapImage);
}
