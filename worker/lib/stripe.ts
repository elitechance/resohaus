// Stripe HTTP wrapper. Pure fetch — no Node SDK.
// Webhook signature verification uses Web Crypto's HMAC SHA-256.

export interface StripeEnv {
  STRIPE_SECRET_KEY: string;
  STRIPE_WEBHOOK_SECRET: string;
}

interface StripeError {
  message: string;
  type?: string;
  code?: string;
}

interface StripeApiResponse<T> {
  error?: StripeError;
}

const STRIPE_API = 'https://api.stripe.com/v1';

async function stripePost<T>(
  env: { STRIPE_SECRET_KEY: string },
  path: string,
  params: Record<string, string>,
  idempotencyKey?: string,
): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
    'Content-Type': 'application/x-www-form-urlencoded',
  };
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  const body = new URLSearchParams(params).toString();
  const res = await fetch(`${STRIPE_API}${path}`, { method: 'POST', headers, body });
  const json = (await res.json()) as T & StripeApiResponse<T>;
  if (!res.ok || json.error) {
    throw new Error(`Stripe ${path} failed: ${json.error?.message ?? res.status}`);
  }
  return json;
}

export interface CheckoutLineItem {
  name: string;
  amountCents: number;
  currency: string;
  qty: number;
}

export interface CreateCheckoutSessionParams {
  customerEmail: string;
  successUrl: string;
  cancelUrl: string;
  lineItems: CheckoutLineItem[];
  taxCents: number;
  shippingCents: number;
  cartId: string;
  metadata?: Record<string, string>;
}

export interface StripeCheckoutSession {
  id: string;
  url: string;
  payment_intent?: string;
  customer_details?: { email?: string };
  amount_total?: number;
}

export async function createCheckoutSession(
  env: { STRIPE_SECRET_KEY: string },
  params: CreateCheckoutSessionParams,
): Promise<StripeCheckoutSession> {
  const body: Record<string, string> = {
    mode: 'payment',
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    customer_email: params.customerEmail,
    'metadata[cart_id]': params.cartId,
  };
  for (const [k, v] of Object.entries(params.metadata ?? {})) {
    body[`metadata[${k}]`] = v;
  }

  let idx = 0;
  for (const li of params.lineItems) {
    body[`line_items[${idx}][price_data][currency]`] = li.currency.toLowerCase();
    body[`line_items[${idx}][price_data][product_data][name]`] = li.name;
    body[`line_items[${idx}][price_data][unit_amount]`] = String(li.amountCents);
    body[`line_items[${idx}][quantity]`] = String(li.qty);
    idx++;
  }

  const currency = params.lineItems[0]?.currency.toLowerCase() ?? 'php';

  if (params.taxCents > 0) {
    body[`line_items[${idx}][price_data][currency]`] = currency;
    body[`line_items[${idx}][price_data][product_data][name]`] = 'VAT';
    body[`line_items[${idx}][price_data][unit_amount]`] = String(params.taxCents);
    body[`line_items[${idx}][quantity]`] = '1';
    idx++;
  }

  if (params.shippingCents > 0) {
    body[`line_items[${idx}][price_data][currency]`] = currency;
    body[`line_items[${idx}][price_data][product_data][name]`] = 'Shipping';
    body[`line_items[${idx}][price_data][unit_amount]`] = String(params.shippingCents);
    body[`line_items[${idx}][quantity]`] = '1';
    idx++;
  }

  return stripePost<StripeCheckoutSession>(
    env,
    '/checkout/sessions',
    body,
    `cart-${params.cartId}-${Date.now()}`,
  );
}

export async function createRefund(
  env: { STRIPE_SECRET_KEY: string },
  params: { paymentIntent: string; amountCents?: number; reason?: string; idempotencyKey?: string },
): Promise<{ id: string; amount: number; status: string }> {
  const body: Record<string, string> = { payment_intent: params.paymentIntent };
  if (params.amountCents !== undefined) body.amount = String(params.amountCents);
  if (params.reason) body.reason = params.reason;
  return stripePost(env, '/refunds', body, params.idempotencyKey ?? `refund-${params.paymentIntent}-${Date.now()}`);
}

// --- Webhook signature verification ---

export interface VerifiedEvent {
  id: string;
  type: string;
  data: { object: Record<string, unknown> };
  created: number;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function computeStripeSignature(rawBody: string, timestampSec: number, secret: string): Promise<string> {
  const signedPayload = `${timestampSec}.${rawBody}`;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signedPayload));
  return Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string,
  options?: { toleranceSec?: number },
): Promise<VerifiedEvent> {
  if (!signatureHeader) throw new Error('Missing Stripe-Signature header');

  const parts = Object.fromEntries(
    signatureHeader.split(',').map((kv) => {
      const [k, ...v] = kv.split('=');
      return [k.trim(), v.join('=').trim()];
    }),
  );
  const t = parts.t;
  const v1 = parts.v1;
  if (!t || !v1) throw new Error('Malformed Stripe-Signature header');

  const expected = await computeStripeSignature(rawBody, Number(t), secret);
  if (!timingSafeEqual(expected, v1)) throw new Error('Invalid signature');

  const tolerance = options?.toleranceSec ?? 300;
  const ageSec = Math.floor(Date.now() / 1000) - Number(t);
  if (Math.abs(ageSec) > tolerance) throw new Error('Webhook timestamp out of tolerance');

  return JSON.parse(rawBody) as VerifiedEvent;
}
