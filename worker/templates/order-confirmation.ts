// Order confirmation email template — pure function returning HTML string.

export interface OrderConfirmationData {
  shopName: string;
  orderNumber: string;
  customerEmail: string;
  items: { name: string; variantLabel: string; qty: number; unitPriceCents: number; lineTotalCents: number }[];
  subtotalCents: number;
  taxCents: number;
  shippingCents: number;
  discountCents: number;
  totalCents: number;
  currency: string;
  shippingAddress?: { line1: string; line2?: string | null; city: string; region?: string | null; postal: string; country: string } | null;
  supportEmail: string;
}

function fmt(cents: number, currency: string): string {
  const value = (cents / 100).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const symbol = currency === 'PHP' ? '₱' : currency === 'USD' ? '$' : `${currency} `;
  return `${symbol}${value}`;
}

const STYLE = {
  body: 'font-family: system-ui, sans-serif; color: #1a1a1a; max-width: 560px; margin: 0 auto;',
  header: 'border-bottom: 1px solid #e5e3dc; padding: 16px 0; margin-bottom: 16px;',
  h1: 'margin: 0 0 8px; font-size: 20px;',
  muted: 'color: #6b6b6b; font-size: 14px;',
  table: 'width: 100%; border-collapse: collapse; margin: 16px 0;',
  th: 'text-align: left; padding: 8px; border-bottom: 1px solid #e5e3dc; font-size: 12px; text-transform: uppercase; color: #6b6b6b;',
  td: 'padding: 8px; border-bottom: 1px solid #f0eee8;',
  totalsRow: 'padding: 4px 8px;',
  totalLabel: 'text-align: right; padding: 4px 8px;',
  totalValue: 'text-align: right; padding: 4px 8px; font-weight: 600;',
  footer: 'margin-top: 24px; padding-top: 16px; border-top: 1px solid #e5e3dc; color: #6b6b6b; font-size: 12px;',
} as const;

export function renderOrderConfirmation(d: OrderConfirmationData): string {
  const itemsHtml = d.items
    .map(
      (it) => `
      <tr>
        <td style="${STYLE.td}">
          ${escape(it.name)}<br /><span style="${STYLE.muted}">${escape(it.variantLabel)}</span>
        </td>
        <td style="${STYLE.td}; text-align: center;">${it.qty}</td>
        <td style="${STYLE.td}; text-align: right;">${fmt(it.lineTotalCents, d.currency)}</td>
      </tr>`,
    )
    .join('');

  const addressHtml = d.shippingAddress
    ? `<p style="${STYLE.muted}">
        Shipping to:<br />
        ${escape(d.shippingAddress.line1)}${d.shippingAddress.line2 ? '<br />' + escape(d.shippingAddress.line2) : ''}<br />
        ${escape(d.shippingAddress.city)}${d.shippingAddress.region ? ', ' + escape(d.shippingAddress.region) : ''} ${escape(d.shippingAddress.postal)}<br />
        ${escape(d.shippingAddress.country)}
      </p>`
    : '';

  return `
<html>
<body style="${STYLE.body}">
  <div style="${STYLE.header}">
    <h1 style="${STYLE.h1}">${escape(d.shopName)}</h1>
    <p style="${STYLE.muted}">Order ${escape(d.orderNumber)} · paid</p>
  </div>

  <p>Thanks for your order. Here's a summary.</p>

  <table style="${STYLE.table}">
    <thead>
      <tr>
        <th style="${STYLE.th}">Item</th>
        <th style="${STYLE.th}; text-align: center;">Qty</th>
        <th style="${STYLE.th}; text-align: right;">Total</th>
      </tr>
    </thead>
    <tbody>
      ${itemsHtml}
    </tbody>
    <tfoot>
      <tr><td colspan="2" style="${STYLE.totalLabel}">Subtotal</td><td style="${STYLE.totalValue}">${fmt(d.subtotalCents, d.currency)}</td></tr>
      ${d.discountCents > 0 ? `<tr><td colspan="2" style="${STYLE.totalLabel}">Discount</td><td style="${STYLE.totalValue}">-${fmt(d.discountCents, d.currency)}</td></tr>` : ''}
      ${d.taxCents > 0 ? `<tr><td colspan="2" style="${STYLE.totalLabel}">Tax</td><td style="${STYLE.totalValue}">${fmt(d.taxCents, d.currency)}</td></tr>` : ''}
      ${d.shippingCents > 0 ? `<tr><td colspan="2" style="${STYLE.totalLabel}">Shipping</td><td style="${STYLE.totalValue}">${fmt(d.shippingCents, d.currency)}</td></tr>` : ''}
      <tr><td colspan="2" style="${STYLE.totalLabel}; font-weight: 600;">Total</td><td style="${STYLE.totalValue}">${fmt(d.totalCents, d.currency)}</td></tr>
    </tfoot>
  </table>

  ${addressHtml}

  <div style="${STYLE.footer}">
    Questions? Reply to this email or contact ${escape(d.supportEmail)}.
  </div>
</body>
</html>`;
}

function escape(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
