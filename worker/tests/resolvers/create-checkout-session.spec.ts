import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import createCheckoutSession, { __setStripeForTest, __resetStripe } from '../../resolvers/create-checkout-session';
import addToCart from '../../resolvers/add-to-cart';
import addCartDiscount from '../../resolvers/add-cart-discount';
import { resetTestDb } from '../../lib/test/setup-db';
import { seedCatalogFixtures } from '../../lib/test/seed-catalog';
import { seedInventoryFixtures } from '../../lib/test/seed-inventory';
import { buildCtx } from '../../lib/test/build-ctx';
import { env } from 'cloudflare:test';

const ctx = () => buildCtx();
const SESSION = 'sess-checkout';

interface CapturedCall {
  customerEmail: string;
  lineItems: { name: string; amountCents: number; qty: number }[];
  taxCents: number;
  shippingCents: number;
}

describe('createCheckoutSession', () => {
  let captured: CapturedCall | null = null;

  beforeEach(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
    await seedInventoryFixtures();
    captured = null;
    __setStripeForTest({
      createCheckoutSession: async (_env, params) => {
        captured = {
          customerEmail: params.customerEmail,
          lineItems: params.lineItems,
          taxCents: params.taxCents,
          shippingCents: params.shippingCents,
        };
        return { id: 'cs_test_123', url: 'https://checkout.stripe.com/cs_test_123' };
      },
    });
  });

  afterEach(() => {
    __resetStripe();
  });

  it('builds line items + tax line + persists checkout session id', async () => {
    await addToCart(null, { input: { sessionToken: SESSION, variantId: 'VAR-1-S', qty: 2 } }, ctx());
    const result = await createCheckoutSession(
      null,
      {
        input: {
          sessionToken: SESSION,
          customerEmail: 'cust@example.com',
          shippingAddress: {
            line1: '1 Main St',
            city: 'Manila',
            postal: '1000',
            country: 'PH',
          },
        },
      },
      ctx(),
    );
    expect(result.id).toBe('cs_test_123');
    expect(result.url).toContain('checkout.stripe.com');
    expect(captured).not.toBeNull();
    expect(captured!.lineItems.length).toBe(1);
    expect(captured!.lineItems[0].amountCents).toBe(50000);
    expect(captured!.lineItems[0].qty).toBe(2);
    expect(captured!.taxCents).toBe(12000); // 12% of 100000

    const db = (env as { DB: D1Database }).DB;
    const cart = await db
      .prepare(`SELECT stripe_checkout_session_id FROM carts WHERE session_token = ?`)
      .bind(SESSION)
      .first<{ stripe_checkout_session_id: string }>();
    expect(cart?.stripe_checkout_session_id).toBe('cs_test_123');
  });

  it('rejects empty cart', async () => {
    await expect(
      createCheckoutSession(
        null,
        {
          input: {
            sessionToken: 'sess-empty',
            customerEmail: 'a@b.c',
            shippingAddress: { line1: 'x', city: 'y', postal: '1', country: 'PH' },
          },
        },
        ctx(),
      ),
    ).rejects.toThrow(/Cart not found|empty/);
  });

  it('honors discount in tax computation (cart applied WELCOME10)', async () => {
    await addToCart(null, { input: { sessionToken: SESSION, variantId: 'VAR-1-S', qty: 2 } }, ctx());
    await addCartDiscount(null, { input: { sessionToken: SESSION, code: 'WELCOME10' } }, ctx());
    await createCheckoutSession(
      null,
      {
        input: {
          sessionToken: SESSION,
          customerEmail: 'a@b.c',
          shippingAddress: { line1: 'x', city: 'y', postal: '1', country: 'PH' },
        },
      },
      ctx(),
    );
    expect(captured!.taxCents).toBe(10800); // 12% of (100000 - 10000)
  });
});
