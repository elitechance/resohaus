import type { ResolverContext } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';

export default async function adminDeleteVariant(
  _parent: unknown,
  args: { id: string },
  ctx: ResolverContext,
) {
  requireAdmin(ctx);
  // Order line items reference variants; phase 3 introduces order_items.
  // For phase 1 we do a straight delete since no orders exist yet.
  // Phase 3 will add a guard checking order_items and refuse if used.
  const result = await ctx.db
    .prepare(`DELETE FROM product_variants WHERE id = ?`)
    .bind(args.id)
    .run();
  return (result.meta.changes ?? 0) > 0;
}
