export interface OrderShippedData {
  shopName: string;
  orderNumber: string;
  items: { name: string; variantLabel: string; qty: number; unitPriceCents: number; lineTotalCents: number }[];
  currency: string;
  shippingAddress?: { line1: string; line2?: string | null; city: string; region?: string | null; postal: string; country: string };
  trackingNumber?: string;
  trackingCarrier?: string;
  supportEmail: string;
}

const STYLE = {
  body: 'font-family: system-ui, sans-serif; color: #1a1a1a; max-width: 560px; margin: 0 auto;',
  header: 'border-bottom: 1px solid #e5e3dc; padding: 16px 0; margin-bottom: 16px;',
  h1: 'margin: 0 0 8px; font-size: 20px;',
  muted: 'color: #6b6b6b; font-size: 14px;',
  tracking: 'background: #f9f7f1; border-radius: 6px; padding: 12px; margin: 12px 0;',
  footer: 'margin-top: 24px; padding-top: 16px; border-top: 1px solid #e5e3dc; color: #6b6b6b; font-size: 12px;',
};

function escape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function renderOrderShipped(d: OrderShippedData): string {
  const itemsList = d.items
    .map((it) => `<li>${escape(it.name)} — ${escape(it.variantLabel)} × ${it.qty}</li>`)
    .join('');

  const tracking = d.trackingNumber
    ? `<div style="${STYLE.tracking}">
        <strong>Tracking</strong><br />
        ${d.trackingCarrier ? escape(d.trackingCarrier) + ': ' : ''}${escape(d.trackingNumber)}
      </div>`
    : '';

  const address = d.shippingAddress
    ? `<p style="${STYLE.muted}">
        Shipping to:<br />
        ${escape(d.shippingAddress.line1)}${d.shippingAddress.line2 ? '<br />' + escape(d.shippingAddress.line2) : ''}<br />
        ${escape(d.shippingAddress.city)}${d.shippingAddress.region ? ', ' + escape(d.shippingAddress.region) : ''} ${escape(d.shippingAddress.postal)}<br />
        ${escape(d.shippingAddress.country)}
      </p>`
    : '';

  return `
<html><body style="${STYLE.body}">
  <div style="${STYLE.header}">
    <h1 style="${STYLE.h1}">${escape(d.shopName)}</h1>
    <p style="${STYLE.muted}">Order ${escape(d.orderNumber)} · shipped</p>
  </div>
  <p>Your order is on its way.</p>
  <ul>${itemsList}</ul>
  ${tracking}
  ${address}
  <div style="${STYLE.footer}">
    Questions? Reply to this email or contact ${escape(d.supportEmail)}.
  </div>
</body></html>`;
}
