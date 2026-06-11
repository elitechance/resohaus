import type { ResolverContext } from '../lib/types';
import { lazySweep } from '../lib/inventory/lazy-sweep';
import { loadCartById, recomputeAndPersistSubtotal } from '../lib/cart/load-cart';

const RESERVATION_TTL_SEC = 1800;

export default async function updateCartItem(
  _parent: unknown,
  args: { input: { sessionToken: string; itemId: string; qty: number } },
  ctx: ResolverContext,
) {
  const { sessionToken, itemId, qty } = args.input;
  if (qty < 0) throw new Error('qty cannot be negative');

  const item = await ctx.db
    .prepare(
      `SELECT ci.*, c.session_token, c.id as cart_id_from_join
         FROM cart_items ci
         JOIN carts c ON c.id = ci.cart_id
        WHERE ci.id = ?`,
    )
    .bind(itemId)
    .first<{ id: string; cart_id: string; variant_id: string; qty: number; session_token: string }>();
  if (!item || item.session_token !== sessionToken) throw new Error('Cart item not found');

  await lazySweep(ctx.db, [item.variant_id]);

  const oldQty = item.qty;

  // Adjust reservation: delete prior, re-insert if qty > 0
  await ctx.db
    .prepare(`DELETE FROM inventory_reservations WHERE cart_id = ? AND variant_id = ?`)
    .bind(item.cart_id, item.variant_id)
    .run();
  await ctx.db
    .prepare(`UPDATE inventory_levels SET reserved = MAX(0, reserved - ?) WHERE variant_id = ?`)
    .bind(oldQty, item.variant_id)
    .run();

  if (qty === 0) {
    await ctx.db.prepare(`DELETE FROM cart_items WHERE id = ?`).bind(itemId).run();
  } else {
    // Check availability for the new qty
    const inv = await ctx.db
      .prepare(`SELECT on_hand, reserved FROM inventory_levels WHERE variant_id = ?`)
      .bind(item.variant_id)
      .first<{ on_hand: number; reserved: number }>();
    const onHand = inv?.on_hand ?? 0;
    const reserved = inv?.reserved ?? 0;
    if (qty > Math.max(0, onHand - reserved)) {
      throw new Error('Insufficient stock for requested qty');
    }
    await ctx.db
      .prepare(`UPDATE cart_items SET qty = ? WHERE id = ?`)
      .bind(qty, itemId)
      .run();
    const expiresAt = new Date(Date.now() + RESERVATION_TTL_SEC * 1000).toISOString();
    await ctx.db
      .prepare(
        `INSERT INTO inventory_reservations (id, variant_id, cart_id, qty, expires_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .bind(`RSV-${crypto.randomUUID().slice(0, 8)}`, item.variant_id, item.cart_id, qty, expiresAt)
      .run();
    await ctx.db
      .prepare(`UPDATE inventory_levels SET reserved = reserved + ? WHERE variant_id = ?`)
      .bind(qty, item.variant_id)
      .run();
  }

  await recomputeAndPersistSubtotal(ctx.db, item.cart_id);
  return loadCartById(ctx.db, item.cart_id);
}
