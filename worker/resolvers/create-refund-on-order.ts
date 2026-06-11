// Mutation: Mutation.createRefundOnOrder(id, input)
// Filename uses `create-` prefix (recognized Mutation prefix in lokal CLI).

import type { ResolverContext } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';
import { decorateOrder, DbOrderRow } from '../lib/orders/load-order';
import { createRefund } from '../lib/stripe';
import { sendOrderRefundedEmail } from '../lib/email-orders';

interface Input {
  amountCents?: number | null;
  reason?: string | null;
}

// DI hook for tests — fakes the Stripe call without hitting fetch.
type StripeRefundModule = { createRefund: typeof createRefund };
let _stripe: StripeRefundModule = { createRefund };
export function __setStripeRefundForTest(m: StripeRefundModule): void {
  _stripe = m;
}
export function __resetStripeRefund(): void {
  _stripe = { createRefund };
}

export default async function createRefundOnOrder(
  _parent: unknown,
  args: { id: string; input: Input },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);

  const row = await ctx.db
    .prepare(`SELECT * FROM orders WHERE id = ? AND tenant_id = ?`)
    .bind(args.id, auth.tenantId)
    .first<DbOrderRow>();
  if (!row) throw new Error('Order not found');
  if (!row.stripe_payment_intent_id) throw new Error('Order has no payment intent');

  const remaining = row.total_cents - row.refunded_amount_cents;
  if (remaining <= 0) throw new Error('Order has already been fully refunded');

  // Default = full remaining. Validate against remaining.
  const amount = args.input.amountCents ?? remaining;
  if (amount <= 0) throw new Error('Refund amount must be positive');
  if (amount > remaining) {
    throw new Error(`Refund amount exceeds remaining refundable (${remaining})`);
  }

  // Map free-text reason to Stripe enum when possible.
  let stripeReason: string | undefined;
  const r = (args.input.reason ?? '').toLowerCase();
  if (r.includes('duplicate')) stripeReason = 'duplicate';
  else if (r.includes('fraud')) stripeReason = 'fraudulent';
  else if (r.includes('customer')) stripeReason = 'requested_by_customer';

  await _stripe.createRefund(
    { STRIPE_SECRET_KEY: (ctx.env.STRIPE_SECRET_KEY as string) ?? 'sk_test_dummy' },
    {
      paymentIntent: row.stripe_payment_intent_id,
      amountCents: amount,
      reason: stripeReason,
      idempotencyKey: `refund-${row.id}-${Date.now()}`,
    },
  );

  // DB updates
  const newRefunded = row.refunded_amount_cents + amount;
  const newStatus = newRefunded >= row.total_cents ? 'refunded' : row.status;
  const now = new Date().toISOString();
  await ctx.db
    .prepare(
      `UPDATE orders SET refunded_amount_cents = ?, status = ?, updated_at = ? WHERE id = ?`,
    )
    .bind(newRefunded, newStatus, now, args.id)
    .run();

  await ctx.db
    .prepare(
      `INSERT INTO order_events (id, order_id, type, payload_json, created_by) VALUES (?, ?, 'refunded', ?, ?)`,
    )
    .bind(
      `EVT-${crypto.randomUUID().slice(0, 8)}`,
      args.id,
      JSON.stringify({ amountCents: amount, reason: args.input.reason ?? null }),
      auth.userId,
    )
    .run();

  const fresh = await ctx.db
    .prepare(`SELECT * FROM orders WHERE id = ?`)
    .bind(args.id)
    .first<DbOrderRow>();
  const decorated = await decorateOrder(ctx.db, fresh!);

  await sendOrderRefundedEmail(
    ctx.env as { RESEND_API_KEY?: string },
    decorated,
    { amountCents: amount, reason: args.input.reason ?? undefined },
  );

  return decorated;
}
