// Load + map a cart (with items) for the resolver response.

import { computeCartTotals, ComputeTotalsInput } from './totals';

const DEFAULT_TAX_RATE_BPS = 1200; // 12% PH VAT — phase 4 reads from shop_settings.

interface DbCartRow {
  id: string;
  tenant_id: string;
  customer_id: string | null;
  session_token: string;
  status: string;
  subtotal_cents: number;
  discount_cents: number;
  discount_code_id: string | null;
  currency: string;
  stripe_checkout_session_id: string | null;
  last_activity_at: string;
  created_at: string;
  updated_at: string;
}

interface DbCartItemRow {
  id: string;
  cart_id: string;
  variant_id: string;
  qty: number;
  unit_price_cents: number;
  customization_text: string | null;
  customization_photo_asset_id: string | null;
  created_at: string;
}

interface DbDiscountRow {
  id: string;
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  used_count: number;
  usage_limit: number | null;
  expires_at: string | null;
}

export interface CartResponse {
  id: string;
  sessionToken: string;
  customerId: string | null;
  status: string;
  currency: string;
  items: CartItemResponse[];
  discountCode: { id: string; code: string; type: string; value: number } | null;
  subtotalCents: number;
  taxCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
  reservations: { variantId: string; qty: number; expiresAt: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface CartItemResponse {
  id: string;
  variantId: string;
  productSlug: string;
  productName: string;
  variantLabel: string;
  qty: number;
  unitPriceCents: number;
  lineTotalCents: number;
  isTaxExempt: boolean;
  customizationText: string | null;
  customizationPhotoAssetId: string | null;
  customizationPhotoUrl: string | null;
}

export async function loadCartByToken(
  db: D1Database,
  sessionToken: string,
): Promise<CartResponse | null> {
  const cart = await db
    .prepare(`SELECT * FROM carts WHERE session_token = ?`)
    .bind(sessionToken)
    .first<DbCartRow>();
  if (!cart) return null;
  return mapCart(db, cart);
}

export async function loadCartById(db: D1Database, id: string): Promise<CartResponse | null> {
  const cart = await db
    .prepare(`SELECT * FROM carts WHERE id = ?`)
    .bind(id)
    .first<DbCartRow>();
  if (!cart) return null;
  return mapCart(db, cart);
}

async function mapCart(db: D1Database, cart: DbCartRow): Promise<CartResponse> {
  const items = await db
    .prepare(
      `SELECT ci.*, p.slug as product_slug, p.name as product_name, p.is_tax_exempt as is_tax_exempt,
              pv.option_label as variant_label
         FROM cart_items ci
         JOIN product_variants pv ON pv.id = ci.variant_id
         JOIN products p ON p.id = pv.product_id
        WHERE ci.cart_id = ?
        ORDER BY ci.created_at`,
    )
    .bind(cart.id)
    .all<DbCartItemRow & {
      product_slug: string;
      product_name: string;
      is_tax_exempt: number;
      variant_label: string;
    }>();

  const discount = cart.discount_code_id
    ? await db
        .prepare(`SELECT * FROM discount_codes WHERE id = ?`)
        .bind(cart.discount_code_id)
        .first<DbDiscountRow>()
    : null;

  const totalsInput: ComputeTotalsInput = {
    lines: (items.results ?? []).map((r) => ({
      unit_price_cents: r.unit_price_cents,
      qty: r.qty,
      is_tax_exempt: r.is_tax_exempt === 1,
    })),
    taxRateBps: DEFAULT_TAX_RATE_BPS,
    discount: discount ? { type: discount.type, value: discount.value } : null,
    shippingCents: 0,
  };
  const totals = computeCartTotals(totalsInput);

  const reservations = await db
    .prepare(`SELECT variant_id, qty, expires_at FROM inventory_reservations WHERE cart_id = ?`)
    .bind(cart.id)
    .all<{ variant_id: string; qty: number; expires_at: string }>();

  return {
    id: cart.id,
    sessionToken: cart.session_token,
    customerId: cart.customer_id,
    status: cart.status,
    currency: cart.currency,
    items: (items.results ?? []).map((r) => ({
      id: r.id,
      variantId: r.variant_id,
      productSlug: r.product_slug,
      productName: r.product_name,
      variantLabel: r.variant_label,
      qty: r.qty,
      unitPriceCents: r.unit_price_cents,
      lineTotalCents: r.unit_price_cents * r.qty,
      isTaxExempt: r.is_tax_exempt === 1,
      customizationText: r.customization_text,
      customizationPhotoAssetId: r.customization_photo_asset_id,
      // The frontend dev proxy + worker route serve `/assets/download/<assetId>`
      // for any public asset row; we only emit the URL when there's an asset.
      customizationPhotoUrl: r.customization_photo_asset_id
        ? `/assets/download/${r.customization_photo_asset_id}`
        : null,
    })),
    discountCode: discount
      ? { id: discount.id, code: discount.code, type: discount.type, value: discount.value }
      : null,
    subtotalCents: totals.subtotalCents,
    taxCents: totals.taxCents,
    discountCents: totals.discountCents,
    shippingCents: 0,
    totalCents: totals.totalCents,
    reservations: (reservations.results ?? []).map((r) => ({
      variantId: r.variant_id,
      qty: r.qty,
      expiresAt: r.expires_at,
    })),
    createdAt: cart.created_at,
    updatedAt: cart.updated_at,
  };
}

export async function getOrCreateCart(
  db: D1Database,
  tenantId: string,
  sessionToken: string,
): Promise<string> {
  const existing = await db
    .prepare(`SELECT id FROM carts WHERE session_token = ? AND status = 'open'`)
    .bind(sessionToken)
    .first<{ id: string }>();
  if (existing) return existing.id;
  // Pull the shop's current currency from settings so the cart matches the
  // products' currency. Falls back to 'USD' if shop_settings is missing.
  const settings = await db
    .prepare(`SELECT currency FROM shop_settings WHERE id = 1`)
    .first<{ currency: string }>();
  const currency = settings?.currency ?? 'USD';
  const id = `CRT-${crypto.randomUUID().slice(0, 8)}`;
  await db
    .prepare(
      `INSERT INTO carts (id, tenant_id, session_token, status, currency, last_activity_at)
       VALUES (?, ?, ?, 'open', ?, datetime('now'))`,
    )
    .bind(id, tenantId, sessionToken, currency)
    .run();
  return id;
}

export async function recomputeAndPersistSubtotal(
  db: D1Database,
  cartId: string,
): Promise<void> {
  const sum = await db
    .prepare(`SELECT COALESCE(SUM(unit_price_cents * qty), 0) AS s FROM cart_items WHERE cart_id = ?`)
    .bind(cartId)
    .first<{ s: number }>();
  await db
    .prepare(
      `UPDATE carts SET subtotal_cents = ?, last_activity_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`,
    )
    .bind(sum?.s ?? 0, cartId)
    .run();
}
