import { mapVariant } from '../catalog/map-rows';

export interface OrderResponse {
  id: string;
  number: string;
  status: string;
  customerEmail: string | null;
  subtotalCents: number;
  taxCents: number;
  shippingCents: number;
  discountCents: number;
  totalCents: number;
  refundedAmountCents: number;
  currency: string;
  stripePaymentIntentId: string | null;
  shippingAddress: { line1: string; line2?: string | null; city: string; region?: string | null; postal: string; country: string } | null;
  items: OrderItem[];
  events: OrderEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  id: string;
  variantId: string;
  productName: string;
  variantLabel: string;
  qty: number;
  unitPriceCents: number;
  lineTotalCents: number;
  customizationText: string | null;
  customizationPhotoAssetId: string | null;
  customizationPhotoUrl: string | null;
}

export interface OrderEvent {
  id: string;
  type: string;
  payload: string | null; // raw JSON string; schema declares this as String for simplicity.
  createdBy: string | null;
  createdAt: string;
}

export interface DbOrderRow {
  id: string;
  number: string;
  tenant_id: string;
  customer_id: string | null;
  status: string;
  subtotal_cents: number;
  tax_cents: number;
  shipping_cents: number;
  discount_cents: number;
  total_cents: number;
  refunded_amount_cents: number;
  currency: string;
  stripe_payment_intent_id: string | null;
  stripe_checkout_session_id: string | null;
  customer_email: string | null;
  shipping_address_json: string | null;
  shipping_address_id: string | null;
  billing_address_id: string | null;
  created_at: string;
  updated_at: string;
}

export async function decorateOrder(db: D1Database, row: DbOrderRow): Promise<OrderResponse> {
  const items = await db
    .prepare(`SELECT * FROM order_items WHERE order_id = ? ORDER BY created_at`)
    .bind(row.id)
    .all<{
      id: string;
      variant_id: string;
      product_name: string;
      variant_label: string;
      qty: number;
      unit_price_cents: number;
      line_total_cents: number;
      customization_text: string | null;
      customization_photo_asset_id: string | null;
    }>();

  const events = await db
    .prepare(`SELECT * FROM order_events WHERE order_id = ? ORDER BY created_at`)
    .bind(row.id)
    .all<{
      id: string;
      type: string;
      payload_json: string | null;
      created_by: string | null;
      created_at: string;
    }>();

  let shippingAddress: OrderResponse['shippingAddress'] = null;
  if (row.shipping_address_json) {
    try { shippingAddress = JSON.parse(row.shipping_address_json); } catch { /* ignore */ }
  } else if (row.shipping_address_id) {
    const addr = await db
      .prepare(`SELECT line1, line2, city, region, postal, country FROM addresses WHERE id = ?`)
      .bind(row.shipping_address_id)
      .first<{ line1: string; line2: string | null; city: string; region: string | null; postal: string; country: string }>();
    if (addr) shippingAddress = addr;
  }

  return {
    id: row.id,
    number: row.number,
    status: row.status,
    customerEmail: row.customer_email,
    subtotalCents: row.subtotal_cents,
    taxCents: row.tax_cents,
    shippingCents: row.shipping_cents,
    discountCents: row.discount_cents,
    totalCents: row.total_cents,
    refundedAmountCents: row.refunded_amount_cents,
    currency: row.currency,
    stripePaymentIntentId: row.stripe_payment_intent_id,
    shippingAddress,
    items: (items.results ?? []).map((it) => ({
      id: it.id,
      variantId: it.variant_id,
      productName: it.product_name,
      variantLabel: it.variant_label,
      qty: it.qty,
      unitPriceCents: it.unit_price_cents,
      lineTotalCents: it.line_total_cents,
      customizationText: it.customization_text,
      customizationPhotoAssetId: it.customization_photo_asset_id,
      customizationPhotoUrl: it.customization_photo_asset_id
        ? `/assets/download/${it.customization_photo_asset_id}`
        : null,
    })),
    events: (events.results ?? []).map((e) => {
      return { id: e.id, type: e.type, payload: e.payload_json, createdBy: e.created_by, createdAt: e.created_at };
    }),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
