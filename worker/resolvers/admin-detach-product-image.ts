import type { ResolverContext } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';

export default async function adminDetachProductImage(
  _parent: unknown,
  args: { productImageId: string; trash?: boolean | null },
  ctx: ResolverContext,
) {
  requireAdmin(ctx);

  const row = await ctx.db
    .prepare(`SELECT asset_id FROM product_images WHERE id = ?`)
    .bind(args.productImageId)
    .first<{ asset_id: string }>();
  if (!row) return false;

  await ctx.db
    .prepare(`DELETE FROM product_images WHERE id = ?`)
    .bind(args.productImageId)
    .run();

  if (args.trash) {
    // Soft-trash via assets module's status convention.
    await ctx.db
      .prepare(`UPDATE assets SET status = 'TRASHED' WHERE id = ?`)
      .bind(row.asset_id)
      .run();
  }
  return true;
}
