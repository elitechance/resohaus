import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { env } from 'cloudflare:test';
import createRefundOnOrder, { __setStripeRefundForTest, __resetStripeRefund } from '../../resolvers/create-refund-on-order';
import { resetTestDb } from '../../lib/test/setup-db';
import { seedOrderFixture } from '../../lib/test/seed-orders';
import { buildCtx } from '../../lib/test/build-ctx';
import { __setEmailForTest, __resetEmail } from '../../lib/email-orders';

const owner = () => buildCtx({ roles: ['OWNER'] });

describe('createRefundOnOrder', () => {
  let orderId: string;
  let stripeCalled: { paymentIntent: string; amountCents?: number; reason?: string } | null;
  let emailSubject: string | null;

  beforeEach(async () => {
    await resetTestDb();
    const r = await seedOrderFixture({ status: 'paid' }); // total_cents=112000
    orderId = r.orderId;
    stripeCalled = null;
    emailSubject = null;

    __setStripeRefundForTest({
      createRefund: async (_e, params) => {
        stripeCalled = params;
        return { id: 'rf_test_123', amount: params.amountCents ?? 0, status: 'succeeded' };
      },
    });
    __setEmailForTest({
      sendEmail: async (_e, params) => {
        emailSubject = params.subject;
        return { id: 'em_test', ok: true };
      },
    });
    (env as { RESEND_API_KEY: string }).RESEND_API_KEY = 're_test_dummy';
  });

  afterEach(() => {
    __resetStripeRefund();
    __resetEmail();
  });

  it('full refund flips status to refunded', async () => {
    const o = await createRefundOnOrder(null, { id: orderId, input: {} }, owner());
    expect(o.status).toBe('refunded');
    expect(o.refundedAmountCents).toBe(112000);
    expect(stripeCalled?.amountCents).toBe(112000);
    const lastEvent = o.events[o.events.length - 1];
    expect(lastEvent?.type).toBe('refunded');
  });

  it('partial refund leaves status paid + accumulates refunded amount', async () => {
    const o1 = await createRefundOnOrder(null, { id: orderId, input: { amountCents: 50000 } }, owner());
    expect(o1.status).toBe('paid');
    expect(o1.refundedAmountCents).toBe(50000);
    const o2 = await createRefundOnOrder(null, { id: orderId, input: { amountCents: 50000 } }, owner());
    expect(o2.status).toBe('paid');
    expect(o2.refundedAmountCents).toBe(100000);
  });

  it('refunds totaling the full amount flip to refunded', async () => {
    await createRefundOnOrder(null, { id: orderId, input: { amountCents: 50000 } }, owner());
    const final = await createRefundOnOrder(null, { id: orderId, input: { amountCents: 62000 } }, owner());
    expect(final.status).toBe('refunded');
    expect(final.refundedAmountCents).toBe(112000);
  });

  it('rejects amount exceeding remaining refundable', async () => {
    await createRefundOnOrder(null, { id: orderId, input: { amountCents: 100000 } }, owner());
    await expect(
      createRefundOnOrder(null, { id: orderId, input: { amountCents: 50000 } }, owner()),
    ).rejects.toThrow(/exceeds remaining/);
  });

  it('rejects fully-refunded order', async () => {
    await createRefundOnOrder(null, { id: orderId, input: {} }, owner());
    await expect(
      createRefundOnOrder(null, { id: orderId, input: { amountCents: 1 } }, owner()),
    ).rejects.toThrow(/already.*refunded/);
  });

  it('maps free-text reason to Stripe enum', async () => {
    await createRefundOnOrder(null, { id: orderId, input: { reason: 'customer requested it' } }, owner());
    expect(stripeCalled?.reason).toBe('requested_by_customer');
  });

  it('triggers refund email', async () => {
    await createRefundOnOrder(null, { id: orderId, input: {} }, owner());
    expect(emailSubject).toContain('refund');
  });

  it('rejects non-admin', async () => {
    await expect(
      createRefundOnOrder(null, { id: orderId, input: {} }, buildCtx({ roles: ['CUSTOMER'] })),
    ).rejects.toThrow();
  });
});
