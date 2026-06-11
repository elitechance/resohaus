import type { ResolverContext } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';

export default async function adminAdjustStock(
  _parent: unknown,
  args: { variantId: string; delta: number },
  ctx: ResolverContext,
) {
  requireAdmin(ctx);
  const existing = await ctx.db
    .prepare(`SELECT on_hand FROM inventory_levels WHERE variant_id = ?`)
    .bind(args.variantId)
    .first<{ on_hand: number }>();
  if (!existing) {
    await ctx.db
      .prepare(`INSERT INTO inventory_levels (variant_id, on_hand, reserved) VALUES (?, ?, 0)`)
      .bind(args.variantId, Math.max(0, args.delta))
      .run();
    return Math.max(0, args.delta);
  }
  const next = Math.max(0, existing.on_hand + args.delta);
  await ctx.db
    .prepare(`UPDATE inventory_levels SET on_hand = ? WHERE variant_id = ?`)
    .bind(next, args.variantId)
    .run();
  return next;
}
