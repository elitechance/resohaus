import type { ResolverContext } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';

export default async function adminRemoveDiscountCode(
  _parent: unknown,
  args: { id: string },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);
  const result = await ctx.db
    .prepare(`UPDATE discount_codes SET expires_at = datetime('now', '-1 second') WHERE id = ? AND tenant_id = ?`)
    .bind(args.id, auth.tenantId)
    .run();
  return (result.meta.changes ?? 0) > 0;
}
