// Pure DB function: convert a paid cart into an order.
// Idempotency is enforced by the unique stripe_checkout_session_id on orders.

const TENANT_ID = 'TENANT-RESOHAUS';

export interface CreateOrderInput {
  cartId: string;
  stripeCheckoutSessionId: string;
  stripePaymentIntentId: string | null;
  customerEmail: string;
  shippingAddressJson?: string | null;
}

export interface CreatedOrder {
  id: string;
  number: string;
}

async function nextOrderNumber(db: D1Database): Promise<string> {
  // Phase 4: atomic UPDATE … RETURNING from shop_settings.next_order_seq.
  // Falls back to max+1 if shop_settings doesn't exist (older test DBs).
  try {
    const updated = await db
      .prepare(
        `UPDATE shop_settings SET next_order_seq = next_order_seq + 1 WHERE id = 1 RETURNING next_order_seq`,
      )
      .first<{ next_order_seq: number }>();
    if (updated?.next_order_seq) {
      // The bumped value is the NEXT seq for the future order; this order uses (returned - 1).
      const seq = updated.next_order_seq - 1;
      return `RH-${String(seq).padStart(6, '0')}`;
    }
  } catch {
    // shop_settings missing — fall through
  }
  // Fallback for older test DBs without shop_settings
  const row = await db
    .prepare(`SELECT number FROM orders ORDER BY created_at DESC LIMIT 1`)
    .first<{ number: string }>();
  let next = 1;
  if (row?.number) {
    const m = /^RH-(\d+)/.exec(row.number);
    if (m) next = Number(m[1]) + 1;
  }
  return `RH-${String(next).padStart(6, '0')}`;
}

export async function createOrderFromCart(db: D1Database, input: CreateOrderInput): Promise<CreatedOrder> {
  // Idempotency: if an order already exists for this checkout session, return it
  const existing = await db
    .prepare(`SELECT id, number FROM orders WHERE stripe_checkout_session_id = ?`)
    .bind(input.stripeCheckoutSessionId)
    .first<{ id: string; number: string }>();
  if (existing) return existing;

  // Load cart + items
  const cart = await db
    .prepare(`SELECT * FROM carts WHERE id = ?`)
    .bind(input.cartId)
    .first<{
      id: string;
      tenant_id: string;
      subtotal_cents: number;
      discount_cents: number;
      discount_code_id: string | null;
      currency: string;
    }>();
  if (!cart) throw new Error(`Cart ${input.cartId} not found`);

  const items = await db
    .prepare(
      `SELECT ci.*, p.name as product_name, p.is_tax_exempt as is_tax_exempt, pv.option_label as variant_label
         FROM cart_items ci
         JOIN product_variants pv ON pv.id = ci.variant_id
         JOIN products p ON p.id = pv.product_id
        WHERE ci.cart_id = ?`,
    )
    .bind(input.cartId)
    .all<{
      id: string;
      variant_id: string;
      qty: number;
      unit_price_cents: number;
      product_name: string;
      variant_label: string;
      is_tax_exempt: number;
      customization_text: string | null;
      customization_photo_asset_id: string | null;
    }>();

  // Discount + tax recomputation (mirrors loadCart's logic, kept inline to avoid env coupling)
  const subtotal = (items.results ?? []).reduce((s, it) => s + it.unit_price_cents * it.qty, 0);
  let discountCents = 0;
  let discount: { type: 'percent' | 'fixed'; value: number } | null = null;
  if (cart.discount_code_id) {
    const dc = await db
      .prepare(`SELECT type, value FROM discount_codes WHERE id = ?`)
      .bind(cart.discount_code_id)
      .first<{ type: 'percent' | 'fixed'; value: number }>();
    if (dc) {
      discount = dc;
      if (dc.type === 'percent') {
        discountCents = Math.floor((subtotal * Math.max(0, Math.min(100, dc.value))) / 100);
      } else {
        discountCents = Math.min(dc.value, subtotal);
      }
    }
  }
  const taxableSubtotal = (items.results ?? [])
    .filter((it) => it.is_tax_exempt !== 1)
    .reduce((s, it) => s + it.unit_price_cents * it.qty, 0);
  const discountOnTaxable = subtotal === 0 ? 0 : Math.floor((discountCents * taxableSubtotal) / subtotal);
  const taxableAfter = Math.max(0, taxableSubtotal - discountOnTaxable);
  const taxCents = Math.floor((taxableAfter * 1200) / 10000);
  const shippingCents = 0;
  const totalCents = Math.max(0, subtotal - discountCents + taxCents + shippingCents);

  // Customer (find or create by email)
  let customer = await db
    .prepare(`SELECT id FROM customers WHERE tenant_id = ? AND email = ?`)
    .bind(TENANT_ID, input.customerEmail)
    .first<{ id: string }>();
  if (!customer) {
    const cid = `CUS-${crypto.randomUUID().slice(0, 8)}`;
    await db
      .prepare(
        `INSERT INTO customers (id, tenant_id, email) VALUES (?, ?, ?)`,
      )
      .bind(cid, TENANT_ID, input.customerEmail)
      .run();
    customer = { id: cid };
  }

  const orderId = `ORD-${crypto.randomUUID().slice(0, 8)}`;
  const number = await nextOrderNumber(db);
  const now = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO orders (
        id, number, tenant_id, customer_id, status,
        subtotal_cents, tax_cents, shipping_cents, discount_cents, total_cents,
        currency, stripe_payment_intent_id, stripe_checkout_session_id,
        customer_email, shipping_address_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'paid', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      orderId,
      number,
      TENANT_ID,
      customer.id,
      subtotal,
      taxCents,
      shippingCents,
      discountCents,
      totalCents,
      cart.currency,
      input.stripePaymentIntentId,
      input.stripeCheckoutSessionId,
      input.customerEmail,
      input.shippingAddressJson ?? null,
      now,
      now,
    )
    .run();

  // Order items snapshot — copy customization fields from cart_items so the
  // admin can fulfil per-line custom orders.
  for (const it of items.results ?? []) {
    await db
      .prepare(
        `INSERT INTO order_items (id, order_id, variant_id, product_name, variant_label, qty, unit_price_cents, line_total_cents, customization_text, customization_photo_asset_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        `OLN-${crypto.randomUUID().slice(0, 8)}`,
        orderId,
        it.variant_id,
        it.product_name,
        it.variant_label,
        it.qty,
        it.unit_price_cents,
        it.unit_price_cents * it.qty,
        it.customization_text,
        it.customization_photo_asset_id,
      )
      .run();
  }

  // Decrement on_hand, release reservations, mark cart converted
  for (const it of items.results ?? []) {
    await db
      .prepare(
        `UPDATE inventory_levels SET on_hand = MAX(0, on_hand - ?), reserved = MAX(0, reserved - ?) WHERE variant_id = ?`,
      )
      .bind(it.qty, it.qty, it.variant_id)
      .run();
  }
  await db
    .prepare(`DELETE FROM inventory_reservations WHERE cart_id = ?`)
    .bind(input.cartId)
    .run();
  await db
    .prepare(`UPDATE carts SET status = 'converted', updated_at = ? WHERE id = ?`)
    .bind(now, input.cartId)
    .run();

  // Increment discount usage if applied
  if (discount && cart.discount_code_id) {
    await db
      .prepare(`UPDATE discount_codes SET used_count = used_count + 1 WHERE id = ?`)
      .bind(cart.discount_code_id)
      .run();
  }

  // Order events
  await db
    .prepare(
      `INSERT INTO order_events (id, order_id, type, payload_json) VALUES (?, ?, 'created', ?)`,
    )
    .bind(`EVT-${crypto.randomUUID().slice(0, 8)}`, orderId, JSON.stringify({ source: 'webhook' }))
    .run();
  await db
    .prepare(
      `INSERT INTO order_events (id, order_id, type, payload_json) VALUES (?, ?, 'paid', ?)`,
    )
    .bind(
      `EVT-${crypto.randomUUID().slice(0, 8)}`,
      orderId,
      JSON.stringify({ stripeSessionId: input.stripeCheckoutSessionId, totalCents }),
    )
    .run();

  return { id: orderId, number };
}
