import type { ResolverContext } from '../lib/types';
import { loadCartById, getOrCreateCart } from '../lib/cart/load-cart';

const TENANT_ID = 'TENANT-RESOHAUS';

export default async function addCartDiscount(
  _parent: unknown,
  args: { input: { sessionToken: string; code: string } },
  ctx: ResolverContext,
) {
  const code = args.input.code.trim().toUpperCase();
  if (!code) throw new Error('Code is required');

  // Lookup discount
  const discount = await ctx.db
    .prepare(
      `SELECT * FROM discount_codes WHERE tenant_id = ? AND UPPER(code) = ?`,
    )
    .bind(TENANT_ID, code)
    .first<{
      id: string;
      code: string;
      type: 'percent' | 'fixed';
      value: number;
      usage_limit: number | null;
      used_count: number;
      expires_at: string | null;
    }>();
  if (!discount) throw new Error('Invalid code');
  if (discount.expires_at && new Date(discount.expires_at) < new Date()) {
    throw new Error('Code has expired');
  }
  if (discount.usage_limit !== null && discount.used_count >= discount.usage_limit) {
    throw new Error('Code has reached its usage limit');
  }

  const cartId = await getOrCreateCart(ctx.db, TENANT_ID, args.input.sessionToken);
  await ctx.db
    .prepare(
      `UPDATE carts SET discount_code_id = ?, last_activity_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`,
    )
    .bind(discount.id, cartId)
    .run();
  return loadCartById(ctx.db, cartId);
}
