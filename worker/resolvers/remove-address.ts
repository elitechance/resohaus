import type { ResolverContext } from '../lib/types';
import { requireAuth } from '../lib/auth/require';

export default async function removeAddress(
  _parent: unknown,
  args: { id: string },
  ctx: ResolverContext,
) {
  const auth = requireAuth(ctx);
  const customer = await ctx.db
    .prepare(`SELECT id FROM customers WHERE tenant_id = ? AND user_id = ?`)
    .bind(auth.tenantId, auth.userId)
    .first<{ id: string }>();
  if (!customer) return false;

  const existing = await ctx.db
    .prepare(`SELECT id, kind, is_default FROM addresses WHERE id = ? AND customer_id = ?`)
    .bind(args.id, customer.id)
    .first<{ id: string; kind: string; is_default: number }>();
  if (!existing) return false;

  await ctx.db
    .prepare(`DELETE FROM addresses WHERE id = ?`)
    .bind(args.id)
    .run();

  // Promote another address of the same kind if this was default
  if (existing.is_default === 1) {
    const next = await ctx.db
      .prepare(`SELECT id FROM addresses WHERE customer_id = ? AND kind = ? ORDER BY created_at DESC LIMIT 1`)
      .bind(customer.id, existing.kind)
      .first<{ id: string }>();
    if (next) {
      await ctx.db
        .prepare(`UPDATE addresses SET is_default = 1 WHERE id = ?`)
        .bind(next.id)
        .run();
    }
  }
  return true;
}
