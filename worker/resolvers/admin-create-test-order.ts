// Test-only helper: create a fully-formed paid order without going through Stripe.
// Used by phase 3 e2e setup. NOT for production use — guarded by admin role.

import type { ResolverContext } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';

export default async function adminCreateTestOrder(
  _parent: unknown,
  args: { number: string; customerEmail: string },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);

  const orderId = `ORD-test-${crypto.randomUUID().slice(0, 8)}`;
  const customerId = `CUS-test-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();

  await ctx.db
    .prepare(
      `INSERT OR IGNORE INTO customers (id, tenant_id, email) VALUES (?, ?, ?)`,
    )
    .bind(customerId, auth.tenantId, args.customerEmail)
    .run();

  await ctx.db
    .prepare(
      `INSERT INTO orders (
        id, number, tenant_id, customer_id, status,
        subtotal_cents, tax_cents, shipping_cents, discount_cents, total_cents,
        currency, customer_email, shipping_address_json,
        stripe_checkout_session_id, stripe_payment_intent_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'paid', 100000, 12000, 0, 0, 112000, 'PHP', ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      orderId,
      args.number,
      auth.tenantId,
      customerId,
      args.customerEmail,
      JSON.stringify({ line1: '1 Main St', city: 'Manila', postal: '1000', country: 'PH' }),
      `cs_test_${orderId}`,
      `pi_test_${orderId}`,
      now,
      now,
    )
    .run();

  // Find any product variant to attach (or use a placeholder)
  const variant = await ctx.db
    .prepare(`SELECT pv.id, pv.option_label, p.name as product_name FROM product_variants pv JOIN products p ON p.id = pv.product_id LIMIT 1`)
    .first<{ id: string; option_label: string; product_name: string }>();
  if (variant) {
    await ctx.db
      .prepare(
        `INSERT INTO order_items (id, order_id, variant_id, product_name, variant_label, qty, unit_price_cents, line_total_cents)
         VALUES (?, ?, ?, ?, ?, 2, 50000, 100000)`,
      )
      .bind(`OLN-${orderId}`, orderId, variant.id, variant.product_name, variant.option_label)
      .run();
  }

  await ctx.db
    .prepare(
      `INSERT INTO order_events (id, order_id, type, payload_json) VALUES (?, ?, 'created', '{}')`,
    )
    .bind(`EVT-c-${orderId}`, orderId)
    .run();
  await ctx.db
    .prepare(
      `INSERT INTO order_events (id, order_id, type, payload_json) VALUES (?, ?, 'paid', '{}')`,
    )
    .bind(`EVT-p-${orderId}`, orderId)
    .run();

  return { id: orderId, number: args.number };
}
