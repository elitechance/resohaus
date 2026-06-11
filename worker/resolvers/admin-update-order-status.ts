import type { ResolverContext } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';
import { decorateOrder, DbOrderRow } from '../lib/orders/load-order';
import { validateTransition, OrderStatus } from '../lib/orders/status-transition';
import { sendOrderShippedEmail } from '../lib/email-orders';

interface Input {
  status: OrderStatus;
  trackingNumber?: string | null;
  trackingCarrier?: string | null;
  note?: string | null;
}

export default async function adminUpdateOrderStatus(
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

  const from = row.status as OrderStatus;
  const to = args.input.status;
  validateTransition(from, to);

  const now = new Date().toISOString();
  await ctx.db
    .prepare(`UPDATE orders SET status = ?, updated_at = ? WHERE id = ?`)
    .bind(to, now, args.id)
    .run();

  const payload: Record<string, unknown> = { from, to };
  if (args.input.note) payload.note = args.input.note;
  if (args.input.trackingNumber) payload.trackingNumber = args.input.trackingNumber;
  if (args.input.trackingCarrier) payload.trackingCarrier = args.input.trackingCarrier;

  await ctx.db
    .prepare(
      `INSERT INTO order_events (id, order_id, type, payload_json, created_by) VALUES (?, ?, ?, ?, ?)`,
    )
    .bind(`EVT-${crypto.randomUUID().slice(0, 8)}`, args.id, to, JSON.stringify(payload), auth.userId)
    .run();

  // Re-load decorated order
  const fresh = await ctx.db
    .prepare(`SELECT * FROM orders WHERE id = ?`)
    .bind(args.id)
    .first<DbOrderRow>();
  const decorated = await decorateOrder(ctx.db, fresh!);

  // Trigger shipping email on shipped transition
  if (to === 'shipped') {
    await sendOrderShippedEmail(
      ctx.env as { RESEND_API_KEY?: string },
      decorated,
      { number: args.input.trackingNumber ?? undefined, carrier: args.input.trackingCarrier ?? undefined },
    );
  }

  return decorated;
}
