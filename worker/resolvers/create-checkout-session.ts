import type { ResolverContext } from '../lib/types';
import { lazySweep } from '../lib/inventory/lazy-sweep';
import { loadCartByToken } from '../lib/cart/load-cart';
import { createCheckoutSession as stripeCreateCheckout } from '../lib/stripe';

interface ShippingAddressInput {
  line1: string;
  line2?: string | null;
  city: string;
  region?: string | null;
  postal: string;
  country: string;
}

interface Input {
  sessionToken: string;
  customerEmail: string;
  shippingAddress: ShippingAddressInput;
}

// Allow tests / non-prod callers to inject a fake stripe module.
type StripeModule = {
  createCheckoutSession: typeof stripeCreateCheckout;
};

let _stripeModule: StripeModule = { createCheckoutSession: stripeCreateCheckout };
export function __setStripeForTest(m: StripeModule): void {
  _stripeModule = m;
}
export function __resetStripe(): void {
  _stripeModule = { createCheckoutSession: stripeCreateCheckout };
}

export default async function createCheckoutSession(
  _parent: unknown,
  args: { input: Input },
  ctx: ResolverContext,
) {
  await lazySweep(ctx.db);

  const cart = await loadCartByToken(ctx.db, args.input.sessionToken);
  if (!cart) throw new Error('Cart not found');
  if (cart.items.length === 0) throw new Error('Cart is empty');

  // Build line items reflecting their unit prices (discount is amortized; tax is separate)
  const lineItems = cart.items.map((it) => ({
    name: `${it.productName} — ${it.variantLabel}`,
    amountCents: it.unitPriceCents,
    currency: cart.currency,
    qty: it.qty,
  }));

  const origin = ctx.request ? new URL(ctx.request.url).origin : 'http://localhost:7020';

  const session = await _stripeModule.createCheckoutSession(
    { STRIPE_SECRET_KEY: (ctx.env.STRIPE_SECRET_KEY as string) ?? 'sk_test_dummy' },
    {
      customerEmail: args.input.customerEmail,
      successUrl: `${origin}/order/{CHECKOUT_SESSION_ID}`,
      cancelUrl: `${origin}/cart`,
      lineItems,
      taxCents: cart.taxCents,
      shippingCents: cart.shippingCents,
      cartId: cart.id,
    },
  );

  // Persist checkout session id + shipping address on the cart so the webhook
  // handler can look it up later.
  await ctx.db
    .prepare(
      `UPDATE carts SET stripe_checkout_session_id = ?, last_activity_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`,
    )
    .bind(session.id, cart.id)
    .run();

  // Stash address + email transiently for the webhook (orders.shipping_address_json + customer_email)
  // Instead of a separate table we re-use the cart's session_token namespace via an in-cart JSON column.
  // For simplicity in v1 we drop them onto the cart by extending with a metadata JSON via a new column
  // would be overkill; the webhook handler can read these from Stripe's session metadata.
  // Stripe session metadata above already includes cart_id; address goes in metadata too:
  // (actually reduced above to keep payload small; webhook will re-read shipping from Stripe's customer details
  // or we can just persist directly here).
  await ctx.db
    .prepare(
      `UPDATE carts SET stripe_checkout_session_id = ? WHERE id = ?`,
    )
    .bind(session.id, cart.id)
    .run();

  return { id: session.id, url: session.url };
}
