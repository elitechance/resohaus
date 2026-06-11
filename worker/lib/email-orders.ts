// Helper for sending fulfilment emails. Wraps the email lib + templates.
// Failures log; never roll back the action that triggered the email.

import { sendEmail } from './email';
import { renderOrderConfirmation } from '../templates/order-confirmation';
import { renderOrderShipped } from '../templates/order-shipped';
import { renderOrderRefunded } from '../templates/order-refunded';
import type { OrderResponse } from './orders/load-order';

export type EmailModule = {
  sendEmail: typeof sendEmail;
};

let _email: EmailModule = { sendEmail };
export function __setEmailForTest(m: EmailModule): void {
  _email = m;
}
export function __resetEmail(): void {
  _email = { sendEmail };
}

interface Env {
  RESEND_API_KEY?: string;
}

export async function sendOrderShippedEmail(
  env: Env,
  order: OrderResponse,
  tracking?: { number?: string; carrier?: string },
): Promise<void> {
  if (!order.customerEmail || !env.RESEND_API_KEY) return;
  try {
    await _email.sendEmail({ RESEND_API_KEY: env.RESEND_API_KEY }, {
      to: order.customerEmail,
      subject: `Resohaus order ${order.number} — shipped`,
      html: renderOrderShipped({
        shopName: 'Resohaus',
        orderNumber: order.number,
        items: order.items.map((it) => ({
          name: it.productName,
          variantLabel: it.variantLabel,
          qty: it.qty,
          unitPriceCents: it.unitPriceCents,
          lineTotalCents: it.lineTotalCents,
        })),
        currency: order.currency,
        shippingAddress: order.shippingAddress ?? undefined,
        trackingNumber: tracking?.number,
        trackingCarrier: tracking?.carrier,
        supportEmail: 'support@resohaus.co',
      }),
    });
  } catch (err) {
    console.warn('shipping email failed', err);
  }
}

export async function sendOrderRefundedEmail(
  env: Env,
  order: OrderResponse,
  refund: { amountCents: number; reason?: string },
): Promise<void> {
  if (!order.customerEmail || !env.RESEND_API_KEY) return;
  try {
    await _email.sendEmail({ RESEND_API_KEY: env.RESEND_API_KEY }, {
      to: order.customerEmail,
      subject: `Resohaus order ${order.number} — refund processed`,
      html: renderOrderRefunded({
        shopName: 'Resohaus',
        orderNumber: order.number,
        amountCents: refund.amountCents,
        currency: order.currency,
        reason: refund.reason,
        supportEmail: 'support@resohaus.co',
      }),
    });
  } catch (err) {
    console.warn('refund email failed', err);
  }
}

// Re-exports kept here so phase 2 webhook can import a single module
export { renderOrderConfirmation };
