import { describe, it, expect, beforeEach } from 'vitest';
import listMyOrders from '../../resolvers/list-my-orders';
import getMyOrder from '../../resolvers/get-my-order';
import getOrderByNumber from '../../resolvers/get-order-by-number';
import { resetTestDb } from '../../lib/test/setup-db';
import { seedOrderFixture } from '../../lib/test/seed-orders';
import { buildCtx } from '../../lib/test/build-ctx';

describe('listMyOrders', () => {
  let orderId: string;

  beforeEach(async () => {
    await resetTestDb();
    const r = await seedOrderFixture({ customerUserId: 'USR-RH-CUSTOMER-001' });
    orderId = r.orderId;
  });

  it('returns orders for the authenticated customer', async () => {
    const result = await listMyOrders(null, {}, buildCtx({ userId: 'USR-RH-CUSTOMER-001' }));
    expect(result.length).toBe(1);
    expect(result[0].id).toBe(orderId);
    expect(result[0].status).toBe('paid');
  });

  it('returns empty for a user with no orders', async () => {
    const result = await listMyOrders(null, {}, buildCtx({ userId: 'USR-OTHER' }));
    expect(result.length).toBe(0);
  });

  it('rejects unauthenticated', async () => {
    await expect(listMyOrders(null, {}, buildCtx({ userId: '' }))).rejects.toThrow(/Authentication/);
  });
});

describe('getMyOrder', () => {
  let orderId: string;

  beforeEach(async () => {
    await resetTestDb();
    const r = await seedOrderFixture({ customerUserId: 'USR-RH-CUSTOMER-001' });
    orderId = r.orderId;
  });

  it('returns the order for the right customer', async () => {
    const o = await getMyOrder(null, { id: orderId }, buildCtx({ userId: 'USR-RH-CUSTOMER-001' }));
    expect(o?.id).toBe(orderId);
    expect(o?.items.length).toBe(1);
    expect(o?.events.length).toBeGreaterThanOrEqual(1);
  });

  it('returns null when the order belongs to a different customer', async () => {
    const o = await getMyOrder(null, { id: orderId }, buildCtx({ userId: 'USR-OTHER' }));
    expect(o).toBeNull();
  });
});

describe('getOrderByNumber', () => {
  let number: string;

  beforeEach(async () => {
    await resetTestDb();
    const r = await seedOrderFixture({ number: 'RH-000042', customerEmail: 'guest@x.dev' });
    number = r.number;
  });

  it('returns the order when email matches (anonymous tracking)', async () => {
    const o = await getOrderByNumber(
      null,
      { number, email: 'guest@x.dev' },
      buildCtx({ userId: '' }),
    );
    expect(o?.number).toBe(number);
  });

  it('returns null when email does not match', async () => {
    const o = await getOrderByNumber(
      null,
      { number, email: 'wrong@x.dev' },
      buildCtx({ userId: '' }),
    );
    expect(o).toBeNull();
  });

  it('returns null without email when anonymous', async () => {
    const o = await getOrderByNumber(null, { number }, buildCtx({ userId: '' }));
    expect(o).toBeNull();
  });

  it('returns null for unknown number', async () => {
    const o = await getOrderByNumber(
      null,
      { number: 'RH-999999', email: 'guest@x.dev' },
      buildCtx({ userId: '' }),
    );
    expect(o).toBeNull();
  });
});
