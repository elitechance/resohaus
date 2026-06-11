import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { env } from 'cloudflare:test';
import adminListOrders from '../../resolvers/admin-list-orders';
import adminGetOrder from '../../resolvers/admin-get-order';
import adminUpdateOrderStatus from '../../resolvers/admin-update-order-status';
import { resetTestDb } from '../../lib/test/setup-db';
import { seedOrderFixture } from '../../lib/test/seed-orders';
import { buildCtx } from '../../lib/test/build-ctx';
import { __setEmailForTest, __resetEmail } from '../../lib/email-orders';

const owner = () => buildCtx({ roles: ['OWNER'] });

describe('adminListOrders', () => {
  beforeEach(async () => {
    await resetTestDb();
    await seedOrderFixture({ number: 'RH-000001', customerEmail: 'a@x.dev' });
    await seedOrderFixture({ number: 'RH-000002', customerEmail: 'b@x.dev', status: 'fulfilling' });
  });

  it('lists all orders for admin', async () => {
    const list = await adminListOrders(null, {}, owner());
    expect(list.length).toBe(2);
  });

  it('filters by status', async () => {
    const list = await adminListOrders(null, { status: ['fulfilling'] }, owner());
    expect(list.length).toBe(1);
    expect(list[0].number).toBe('RH-000002');
  });

  it('searches by number', async () => {
    const list = await adminListOrders(null, { q: '000001' }, owner());
    expect(list.length).toBe(1);
    expect(list[0].number).toBe('RH-000001');
  });

  it('searches by email', async () => {
    const list = await adminListOrders(null, { q: 'b@x.dev' }, owner());
    expect(list.length).toBe(1);
    expect(list[0].customerEmail).toBe('b@x.dev');
  });

  it('rejects non-admin', async () => {
    await expect(adminListOrders(null, {}, buildCtx({ roles: ['CUSTOMER'] }))).rejects.toThrow();
  });
});

describe('adminGetOrder', () => {
  let orderId: string;
  beforeEach(async () => {
    await resetTestDb();
    const r = await seedOrderFixture();
    orderId = r.orderId;
  });

  it('returns the order', async () => {
    const o = await adminGetOrder(null, { id: orderId }, owner());
    expect(o?.id).toBe(orderId);
  });

  it('returns null for unknown id', async () => {
    const o = await adminGetOrder(null, { id: 'ORD-X' }, owner());
    expect(o).toBeNull();
  });
});

describe('adminUpdateOrderStatus', () => {
  let orderId: string;
  let emailSent: { to: string; subject: string } | null;

  beforeEach(async () => {
    await resetTestDb();
    const r = await seedOrderFixture({ status: 'paid' });
    orderId = r.orderId;
    emailSent = null;
    __setEmailForTest({
      sendEmail: async (_env, params) => {
        emailSent = { to: params.to, subject: params.subject };
        return { id: 'em_test', ok: true };
      },
    });
    // Stub RESEND_API_KEY so the email helper doesn't bail out early.
    (env as { RESEND_API_KEY: string }).RESEND_API_KEY = 're_test_dummy';
  });

  afterEach(() => {
    __resetEmail();
  });

  it('paid → fulfilling allowed; writes order_event', async () => {
    const o = await adminUpdateOrderStatus(
      null,
      { id: orderId, input: { status: 'fulfilling' } },
      owner(),
    );
    expect(o?.status).toBe('fulfilling');
    const lastEvent = o?.events[o.events.length - 1];
    expect(lastEvent?.type).toBe('fulfilling');
  });

  it('shipped → pending rejected', async () => {
    await adminUpdateOrderStatus(null, { id: orderId, input: { status: 'fulfilling' } }, owner());
    await adminUpdateOrderStatus(null, { id: orderId, input: { status: 'shipped' } }, owner());
    await expect(
      adminUpdateOrderStatus(null, { id: orderId, input: { status: 'pending' } }, owner()),
    ).rejects.toThrow(/Invalid status transition/);
  });

  it('delivered is terminal', async () => {
    await adminUpdateOrderStatus(null, { id: orderId, input: { status: 'fulfilling' } }, owner());
    await adminUpdateOrderStatus(null, { id: orderId, input: { status: 'shipped' } }, owner());
    await adminUpdateOrderStatus(null, { id: orderId, input: { status: 'delivered' } }, owner());
    await expect(
      adminUpdateOrderStatus(null, { id: orderId, input: { status: 'cancelled' } }, owner()),
    ).rejects.toThrow();
  });

  it('shipped transition triggers shipping email', async () => {
    await adminUpdateOrderStatus(null, { id: orderId, input: { status: 'fulfilling' } }, owner());
    await adminUpdateOrderStatus(
      null,
      { id: orderId, input: { status: 'shipped', trackingNumber: 'TRK-123', trackingCarrier: 'JRS' } },
      owner(),
    );
    expect(emailSent).not.toBeNull();
    expect(emailSent!.subject).toContain('shipped');
  });
});
