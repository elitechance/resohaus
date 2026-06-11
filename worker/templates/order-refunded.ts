export interface OrderRefundedData {
  shopName: string;
  orderNumber: string;
  amountCents: number;
  currency: string;
  reason?: string;
  supportEmail: string;
}

const STYLE = {
  body: 'font-family: system-ui, sans-serif; color: #1a1a1a; max-width: 560px; margin: 0 auto;',
  header: 'border-bottom: 1px solid #e5e3dc; padding: 16px 0; margin-bottom: 16px;',
  h1: 'margin: 0 0 8px; font-size: 20px;',
  muted: 'color: #6b6b6b; font-size: 14px;',
  amountBox: 'background: #f9f7f1; border-radius: 6px; padding: 16px; margin: 12px 0; font-size: 18px; font-weight: 600;',
  footer: 'margin-top: 24px; padding-top: 16px; border-top: 1px solid #e5e3dc; color: #6b6b6b; font-size: 12px;',
};

function escape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmt(cents: number, currency: string): string {
  const value = (cents / 100).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const symbol = currency === 'PHP' ? '₱' : currency === 'USD' ? '$' : `${currency} `;
  return `${symbol}${value}`;
}

export function renderOrderRefunded(d: OrderRefundedData): string {
  return `
<html><body style="${STYLE.body}">
  <div style="${STYLE.header}">
    <h1 style="${STYLE.h1}">${escape(d.shopName)}</h1>
    <p style="${STYLE.muted}">Order ${escape(d.orderNumber)} · refund processed</p>
  </div>
  <p>We've issued a refund for your order.</p>
  <div style="${STYLE.amountBox}">${fmt(d.amountCents, d.currency)}</div>
  ${d.reason ? `<p style="${STYLE.muted}">Reason: ${escape(d.reason)}</p>` : ''}
  <p style="${STYLE.muted}">It can take 5–10 business days for the refund to appear on your statement, depending on your bank.</p>
  <div style="${STYLE.footer}">
    Questions? Reply to this email or contact ${escape(d.supportEmail)}.
  </div>
</body></html>`;
}
