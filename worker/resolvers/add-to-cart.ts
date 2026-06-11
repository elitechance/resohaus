import type { ResolverContext } from '../lib/types';
import { lazySweep } from '../lib/inventory/lazy-sweep';
import {
  loadCartById,
  getOrCreateCart,
  recomputeAndPersistSubtotal,
} from '../lib/cart/load-cart';

const TENANT_ID = 'TENANT-RESOHAUS';
const RESERVATION_TTL_SEC = 1800; // 30 min — phase 4 reads from shop_settings

export interface CustomizationInput {
  text: string;
  photoAssetId?: string | null;
}

export default async function addToCart(
  _parent: unknown,
  args: {
    input: {
      sessionToken: string;
      variantId: string;
      qty: number;
      customization?: CustomizationInput | null;
    };
  },
  ctx: ResolverContext,
) {
  const { sessionToken, variantId, qty, customization } = args.input;
  if (qty <= 0) throw new Error('qty must be positive');

  // Sweep first so accurate availability is read
  await lazySweep(ctx.db, [variantId]);

  // Variant must exist + tenant scope check (variant → product → tenant + customization flags)
  const variant = await ctx.db
    .prepare(
      `SELECT pv.id, pv.price_cents, p.tenant_id,
              p.customization_text_enabled, p.customization_photo_enabled
         FROM product_variants pv
         JOIN products p ON p.id = pv.product_id
        WHERE pv.id = ?`,
    )
    .bind(variantId)
    .first<{
      id: string;
      price_cents: number;
      tenant_id: string;
      customization_text_enabled: number;
      customization_photo_enabled: number;
    }>();
  if (!variant || variant.tenant_id !== TENANT_ID) {
    throw new Error('Variant not found');
  }

  const textEnabled = variant.customization_text_enabled === 1;
  const photoEnabled = variant.customization_photo_enabled === 1;
  const isCustomizable = textEnabled || photoEnabled;
  const customText = customization?.text?.trim() ?? '';
  const customPhotoId = customization?.photoAssetId ?? null;

  // Granular validation:
  // - text required when text mode is on
  // - text rejected when text mode is off
  // - photo rejected when photo mode is off
  // - any customization rejected when product isn't customizable at all
  if (!isCustomizable && (customText.length > 0 || customPhotoId)) {
    throw new Error('CUSTOMIZATION_NOT_SUPPORTED: this product is not customizable');
  }
  if (textEnabled && customText.length === 0) {
    throw new Error('CUSTOMIZATION_REQUIRED: this product requires a customization message');
  }
  if (!textEnabled && customText.length > 0) {
    throw new Error('CUSTOMIZATION_NOT_SUPPORTED: this product does not accept a custom message');
  }
  if (!photoEnabled && customPhotoId) {
    throw new Error('CUSTOMIZATION_NOT_SUPPORTED: this product does not accept a photo');
  }

  // Read current inventory
  const inv = await ctx.db
    .prepare(`SELECT on_hand, reserved FROM inventory_levels WHERE variant_id = ?`)
    .bind(variantId)
    .first<{ on_hand: number; reserved: number }>();
  const onHand = inv?.on_hand ?? 0;
  const reserved = inv?.reserved ?? 0;
  const available = Math.max(0, onHand - reserved);
  if (qty > available) {
    return { __typename: 'OutOfStock', variantId, available, requested: qty };
  }

  // Get/create cart
  const cartId = await getOrCreateCart(ctx.db, TENANT_ID, sessionToken);

  // For customizable products, every add creates a NEW line — two custom orders of
  // the same variant are distinct fulfilment items. For non-customizable products,
  // we still merge by variant.
  const existingLine = isCustomizable
    ? null
    : await ctx.db
        .prepare(`SELECT id, qty FROM cart_items WHERE cart_id = ? AND variant_id = ?`)
        .bind(cartId, variantId)
        .first<{ id: string; qty: number }>();
  if (existingLine) {
    await ctx.db
      .prepare(`UPDATE cart_items SET qty = qty + ? WHERE id = ?`)
      .bind(qty, existingLine.id)
      .run();
  } else {
    await ctx.db
      .prepare(
        `INSERT INTO cart_items (id, cart_id, variant_id, qty, unit_price_cents, customization_text, customization_photo_asset_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        `CLN-${crypto.randomUUID().slice(0, 8)}`,
        cartId,
        variantId,
        qty,
        variant.price_cents,
        textEnabled && customText.length > 0 ? customText : null,
        photoEnabled ? customPhotoId : null,
      )
      .run();
  }

  // Reservation
  const expiresAt = new Date(Date.now() + RESERVATION_TTL_SEC * 1000).toISOString();
  await ctx.db
    .prepare(
      `INSERT INTO inventory_reservations (id, variant_id, cart_id, qty, expires_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .bind(`RSV-${crypto.randomUUID().slice(0, 8)}`, variantId, cartId, qty, expiresAt)
    .run();

  // Ensure inventory_levels row exists, then bump reserved
  if (!inv) {
    await ctx.db
      .prepare(`INSERT INTO inventory_levels (variant_id, on_hand, reserved) VALUES (?, 0, ?)`)
      .bind(variantId, qty)
      .run();
  } else {
    await ctx.db
      .prepare(`UPDATE inventory_levels SET reserved = reserved + ? WHERE variant_id = ?`)
      .bind(qty, variantId)
      .run();
  }

  await recomputeAndPersistSubtotal(ctx.db, cartId);
  const cart = await loadCartById(ctx.db, cartId);
  return { __typename: 'Cart', ...cart };
}
