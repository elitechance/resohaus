// Seed a paid order linked to a known customer for phase 3 specs.

import { env } from 'cloudflare:test';

const TENANT = 'TENANT-RESOHAUS';

export interface SeedOrderOpts {
  number?: string;
  customerEmail?: string;
  customerUserId?: string;
  status?: string;
  totalCents?: number;
}

export async function seedOrderFixture(opts: SeedOrderOpts = {}): Promise<{ orderId: string; customerId: string; number: string }> {
  const db = (env as { DB: D1Database }).DB;
  const number = opts.number ?? 'RH-000001';
  const email = opts.customerEmail ?? 'cust@example.com';
  const userId = opts.customerUserId ?? null;
  const status = opts.status ?? 'paid';
  const totalCents = opts.totalCents ?? 112000;

  // Tenant must exist (post-0013 canonical shape)
  await db
    .prepare(
      `INSERT OR IGNORE INTO tenants (tenant_id, preferred_tenant_id, display_name, is_active, created_at, updated_at)
       VALUES (?, ?, ?, 1, ?, ?)`,
    )
    .bind(TENANT, TENANT, 'Resohaus', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')
    .run();

  // Minimum product + variant so order_items FK resolves
  await db
    .prepare(
      `INSERT OR IGNORE INTO products (id, tenant_id, slug, name, status, base_price_cents, currency)
       VALUES ('PRD-test', ?, 'test-tee', 'Test Tee', 'active', 50000, 'PHP')`,
    )
    .bind(TENANT)
    .run();
  await db
    .prepare(
      `INSERT OR IGNORE INTO product_variants (id, product_id, sku, option_label, price_cents)
       VALUES ('VAR-1-S', 'PRD-test', 'TEE-S', 'Small', 50000)`,
    )
    .run();

  // Customer
  let customerId: string;
  const existing = await db
    .prepare(`SELECT id FROM customers WHERE tenant_id = ? AND email = ?`)
    .bind(TENANT, email)
    .first<{ id: string }>();
  if (existing) {
    customerId = existing.id;
    if (userId) {
      await db
        .prepare(`UPDATE customers SET user_id = ? WHERE id = ?`)
        .bind(userId, existing.id)
        .run();
    }
  } else {
    customerId = `CUS-test-${Math.floor(Math.random() * 1e6)}`;
    await db
      .prepare(`INSERT INTO customers (id, tenant_id, user_id, email) VALUES (?, ?, ?, ?)`)
      .bind(customerId, TENANT, userId, email)
      .run();
  }

  const orderId = `ORD-test-${Math.floor(Math.random() * 1e6)}`;
  await db
    .prepare(
      `INSERT INTO orders (
        id, number, tenant_id, customer_id, status,
        subtotal_cents, tax_cents, shipping_cents, discount_cents, total_cents,
        currency, customer_email, shipping_address_json,
        stripe_checkout_session_id, stripe_payment_intent_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      orderId,
      number,
      TENANT,
      customerId,
      status,
      100000,
      12000,
      0,
      0,
      totalCents,
      'PHP',
      email,
      JSON.stringify({ line1: '1 Main St', city: 'Manila', postal: '1000', country: 'PH' }),
      `cs_${orderId}`,
      `pi_${orderId}`,
    )
    .run();

  await db
    .prepare(
      `INSERT INTO order_items (id, order_id, variant_id, product_name, variant_label, qty, unit_price_cents, line_total_cents)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(`OLN-${orderId}`, orderId, 'VAR-1-S', 'Test Tee', 'Small', 2, 50000, 100000)
    .run();

  await db
    .prepare(
      `INSERT INTO order_events (id, order_id, type, payload_json) VALUES (?, ?, 'created', '{}')`,
    )
    .bind(`EVT-c-${orderId}`, orderId)
    .run();
  if (status === 'paid' || status === 'fulfilling' || status === 'shipped' || status === 'delivered') {
    await db
      .prepare(
        `INSERT INTO order_events (id, order_id, type, payload_json) VALUES (?, ?, 'paid', '{}')`,
      )
      .bind(`EVT-p-${orderId}`, orderId)
      .run();
  }

  return { orderId, customerId, number };
}
