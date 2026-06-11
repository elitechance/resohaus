import type { ResolverContext } from '../lib/types';
import { lazySweep } from '../lib/inventory/lazy-sweep';
import { loadCartById, recomputeAndPersistSubtotal } from '../lib/cart/load-cart';

export default async function removeCartItem(
  _parent: unknown,
  args: { input: { sessionToken: string; itemId: string } },
  ctx: ResolverContext,
) {
  const { sessionToken, itemId } = args.input;

  const item = await ctx.db
    .prepare(
      `SELECT ci.*, c.session_token
         FROM cart_items ci
         JOIN carts c ON c.id = ci.cart_id
        WHERE ci.id = ?`,
    )
    .bind(itemId)
    .first<{ id: string; cart_id: string; variant_id: string; qty: number; session_token: string }>();
  if (!item || item.session_token !== sessionToken) throw new Error('Cart item not found');

  await lazySweep(ctx.db, [item.variant_id]);

  await ctx.db
    .prepare(`DELETE FROM inventory_reservations WHERE cart_id = ? AND variant_id = ?`)
    .bind(item.cart_id, item.variant_id)
    .run();
  await ctx.db
    .prepare(`UPDATE inventory_levels SET reserved = MAX(0, reserved - ?) WHERE variant_id = ?`)
    .bind(item.qty, item.variant_id)
    .run();
  await ctx.db.prepare(`DELETE FROM cart_items WHERE id = ?`).bind(itemId).run();

  await recomputeAndPersistSubtotal(ctx.db, item.cart_id);
  return loadCartById(ctx.db, item.cart_id);
}
