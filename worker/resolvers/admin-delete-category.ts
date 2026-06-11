import type { ResolverContext } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';

export default async function adminDeleteCategory(
  _parent: unknown,
  args: { id: string },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);
  // Reject delete when products are still assigned
  const used = await ctx.db
    .prepare(`SELECT COUNT(*) as n FROM product_category_assignments WHERE category_id = ?`)
    .bind(args.id)
    .first<{ n: number }>();
  if ((used?.n ?? 0) > 0) {
    throw new Error(`Cannot delete: ${used!.n} product(s) still assigned`);
  }
  const result = await ctx.db
    .prepare(`DELETE FROM product_categories WHERE id = ? AND tenant_id = ?`)
    .bind(args.id, auth.tenantId)
    .run();
  return (result.meta.changes ?? 0) > 0;
}
