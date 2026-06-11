import { describe, it, expect, beforeEach } from 'vitest';
import { env } from 'cloudflare:test';
import { handleStripeWebhook } from '../../lib/stripe-webhook';
import { computeStripeSignature } from '../../lib/stripe';
import addToCart from '../../resolvers/add-to-cart';
import { resetTestDb } from '../../lib/test/setup-db';
import { seedCatalogFixtures } from '../../lib/test/seed-catalog';
import { seedInventoryFixtures } from '../../lib/test/seed-inventory';
import { buildCtx } from '../../lib/test/build-ctx';

const SECRET = 're-test-webhook-secret';

async function signedHeader(body: string): Promise<string> {
  const t = Math.floor(Date.now() / 1000);
  const sig = await computeStripeSignature(body, t, SECRET);
  return `t=${t},v1=${sig}`;
}

const SESSION = 'sess-wh';

describe('handleStripeWebhook', () => {
  let cartId: string;

  beforeEach(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
    await seedInventoryFixtures();
    const cart = await addToCart(
      null,
      { input: { sessionToken: SESSION, variantId: 'VAR-1-S', qty: 2 } },
      buildCtx(),
    );
    cartId = cart.id;
  });

  function makeEvent(overrides?: Partial<{ id: string; type: string; cartId: string; sessionId: string }>) {
    return {
      id: overrides?.id ?? 'evt_1',
      type: overrides?.type ?? 'checkout.session.completed',
      created: Math.floor(Date.now() / 1000),
      data: {
        object: {
          id: overrides?.sessionId ?? 'cs_test_1',
          payment_intent: 'pi_test_1',
          customer_email: 'cust@example.com',
          metadata: { cart_id: overrides?.cartId ?? cartId },
        },
      },
    };
  }

  it('rejects invalid signature with 400', async () => {
    const body = JSON.stringify(makeEvent());
    const result = await handleStripeWebhook(body, 't=1,v1=00bad', {
      DB: (env as { DB: D1Database }).DB,
      STRIPE_WEBHOOK_SECRET: SECRET,
    });
    expect(result.status).toBe(400);
  });

  it('creates an order on checkout.session.completed', async () => {
    const body = JSON.stringify(makeEvent());
    const header = await signedHeader(body);
    const result = await handleStripeWebhook(body, header, {
      DB: (env as { DB: D1Database }).DB,
      STRIPE_WEBHOOK_SECRET: SECRET,
    });
    expect(result.status).toBe(200);
    expect(JSON.parse(result.body).orderNumber).toMatch(/^RH-\d{6}/);

    const db = (env as { DB: D1Database }).DB;
    const order = await db
      .prepare(`SELECT status, total_cents FROM orders WHERE stripe_checkout_session_id = ?`)
      .bind('cs_test_1')
      .first<{ status: string; total_cents: number }>();
    expect(order?.status).toBe('paid');
    // 100000 subtotal + 12000 tax = 112000
    expect(order?.total_cents).toBe(112000);
  });

  it('decrements on_hand and clears reservations after order creation', async () => {
    const db = (env as { DB: D1Database }).DB;
    const before = await db
      .prepare(`SELECT on_hand, reserved FROM inventory_levels WHERE variant_id = 'VAR-1-S'`)
      .first<{ on_hand: number; reserved: number }>();
    expect(before?.reserved).toBe(2);

    const body = JSON.stringify(makeEvent());
    await handleStripeWebhook(body, await signedHeader(body), {
      DB: (env as { DB: D1Database }).DB,
      STRIPE_WEBHOOK_SECRET: SECRET,
    });

    const after = await db
      .prepare(`SELECT on_hand, reserved FROM inventory_levels WHERE variant_id = 'VAR-1-S'`)
      .first<{ on_hand: number; reserved: number }>();
    expect(after?.on_hand).toBe(98); // 100 - 2
    expect(after?.reserved).toBe(0);

    const reservations = await db
      .prepare(`SELECT count(*) as n FROM inventory_reservations WHERE cart_id = ?`)
      .bind(cartId)
      .first<{ n: number }>();
    expect(reservations?.n).toBe(0);
  });

  it('is idempotent on duplicate event_id', async () => {
    const body = JSON.stringify(makeEvent({ id: 'evt_dup' }));
    const header = await signedHeader(body);
    const env_ = { DB: (env as { DB: D1Database }).DB, STRIPE_WEBHOOK_SECRET: SECRET };

    const r1 = await handleStripeWebhook(body, header, env_);
    expect(r1.status).toBe(200);

    const r2 = await handleStripeWebhook(body, header, env_);
    expect(r2.status).toBe(200);
    expect(JSON.parse(r2.body).deduped).toBe(true);

    // No duplicate orders
    const db = (env as { DB: D1Database }).DB;
    const count = await db
      .prepare(`SELECT count(*) as n FROM orders WHERE stripe_checkout_session_id = 'cs_test_1'`)
      .first<{ n: number }>();
    expect(count?.n).toBe(1);
  });

  it('triggers email callback on success', async () => {
    let emailedOrderNumber: string | null = null;
    let emailedTo: string | null = null;
    const body = JSON.stringify(makeEvent({ id: 'evt_em' }));
    await handleStripeWebhook(body, await signedHeader(body), {
      DB: (env as { DB: D1Database }).DB,
      STRIPE_WEBHOOK_SECRET: SECRET,
    }, {
      onEmail: async (n, e) => {
        emailedOrderNumber = n;
        emailedTo = e;
      },
    });
    expect(emailedOrderNumber).toMatch(/^RH-/);
    expect(emailedTo).toBe('cust@example.com');
  });

  it('payment_intent.payment_failed is logged but no DB action', async () => {
    const body = JSON.stringify(makeEvent({ id: 'evt_fail', type: 'payment_intent.payment_failed' }));
    const r = await handleStripeWebhook(body, await signedHeader(body), {
      DB: (env as { DB: D1Database }).DB,
      STRIPE_WEBHOOK_SECRET: SECRET,
    });
    expect(r.status).toBe(200);
    const db = (env as { DB: D1Database }).DB;
    const orders = await db.prepare(`SELECT count(*) as n FROM orders`).first<{ n: number }>();
    expect(orders?.n).toBe(0);
  });

  it('increments discount used_count when cart had a discount', async () => {
    const db = (env as { DB: D1Database }).DB;
    // Apply discount to the test cart
    await db
      .prepare(`UPDATE carts SET discount_code_id = 'DSC-WELCOME10' WHERE id = ?`)
      .bind(cartId)
      .run();

    const body = JSON.stringify(makeEvent({ id: 'evt_disc', sessionId: 'cs_disc' }));
    await handleStripeWebhook(body, await signedHeader(body), {
      DB: (env as { DB: D1Database }).DB,
      STRIPE_WEBHOOK_SECRET: SECRET,
    });

    const dc = await db
      .prepare(`SELECT used_count FROM discount_codes WHERE id = 'DSC-WELCOME10'`)
      .first<{ used_count: number }>();
    expect(dc?.used_count).toBe(1);
  });
});
