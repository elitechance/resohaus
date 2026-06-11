// Stripe webhook handler logic. Pure function — the HTTP wiring lives in the
// worker's custom_entry (added in phase 4 task 05). This logic is unit-tested
// against a fake event payload.

import { verifyWebhookSignature } from './stripe';
import { createOrderFromCart } from './orders/create-from-cart';

export interface WebhookEnv {
  DB: D1Database;
  STRIPE_WEBHOOK_SECRET: string;
}

export interface HandleWebhookResult {
  status: number;
  body: string;
}

/** Process a Stripe webhook delivery. Returns an HTTP-shaped result. */
export async function handleStripeWebhook(
  rawBody: string,
  signatureHeader: string | null,
  env: WebhookEnv,
  options?: { onEmail?: (orderNumber: string, email: string) => Promise<void> },
): Promise<HandleWebhookResult> {
  let event;
  try {
    event = await verifyWebhookSignature(rawBody, signatureHeader, env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    return {
      status: 400,
      body: JSON.stringify({ error: err instanceof Error ? err.message : 'invalid' }),
    };
  }

  // Idempotency
  const ins = await env.DB
    .prepare(
      `INSERT OR IGNORE INTO stripe_webhook_events (event_id, type, processed_at) VALUES (?, ?, datetime('now'))`,
    )
    .bind(event.id, event.type)
    .run();
  if ((ins.meta.changes ?? 0) === 0) {
    return { status: 200, body: JSON.stringify({ received: true, deduped: true }) };
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as {
        id: string;
        payment_intent?: string;
        customer_details?: { email?: string };
        customer_email?: string;
        metadata?: { cart_id?: string };
      };
      const cartId = session.metadata?.cart_id;
      const email = session.customer_email ?? session.customer_details?.email ?? '';
      if (!cartId) {
        return { status: 400, body: JSON.stringify({ error: 'missing cart_id metadata' }) };
      }
      const order = await createOrderFromCart(env.DB, {
        cartId,
        stripeCheckoutSessionId: session.id,
        stripePaymentIntentId: session.payment_intent ?? null,
        customerEmail: email,
      });
      if (options?.onEmail) {
        try {
          await options.onEmail(order.number, email);
        } catch (err) {
          console.warn('confirmation email failed', err);
        }
      }
      return { status: 200, body: JSON.stringify({ received: true, orderNumber: order.number }) };
    }
    case 'payment_intent.payment_failed':
    case 'charge.refunded':
    case 'charge.dispute.created':
      // Logged via stripe_webhook_events; no DB action in phase 2.
      return { status: 200, body: JSON.stringify({ received: true }) };
    default:
      return { status: 200, body: JSON.stringify({ received: true, ignored: true }) };
  }
}
