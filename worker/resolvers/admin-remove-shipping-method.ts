import type { ResolverContext } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';

export default async function adminRemoveShippingMethod(
  _parent: unknown,
  args: { id: string },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);
  const result = await ctx.db
    .prepare(`UPDATE shipping_methods SET is_active = 0 WHERE id = ? AND tenant_id = ?`)
    .bind(args.id, auth.tenantId)
    .run();
  return (result.meta.changes ?? 0) > 0;
}
