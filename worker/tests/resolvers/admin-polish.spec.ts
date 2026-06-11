import { describe, it, expect, beforeEach } from 'vitest';
import { env } from 'cloudflare:test';
import adminListDiscountCodes from '../../resolvers/admin-list-discount-codes';
import adminCreateDiscountCode from '../../resolvers/admin-create-discount-code';
import adminUpdateDiscountCode from '../../resolvers/admin-update-discount-code';
import adminRemoveDiscountCode from '../../resolvers/admin-remove-discount-code';
import adminCreateShippingMethod from '../../resolvers/admin-create-shipping-method';
import adminListShippingMethods from '../../resolvers/admin-list-shipping-methods';
import adminUpdateShippingMethod from '../../resolvers/admin-update-shipping-method';
import adminRemoveShippingMethod from '../../resolvers/admin-remove-shipping-method';
import listApplicableShippingMethods from '../../resolvers/list-applicable-shipping-methods';
import getShopSettings from '../../resolvers/get-shop-settings';
import adminUpdateShopSettings from '../../resolvers/admin-update-shop-settings';
import { resetTestDb } from '../../lib/test/setup-db';
import { buildCtx } from '../../lib/test/build-ctx';
import { applicableMethods } from '../../lib/shipping/select';

const owner = () => buildCtx({ roles: ['OWNER'] });
const staff = () => buildCtx({ roles: ['STAFF'] });
const customer = () => buildCtx({ roles: ['CUSTOMER'] });

async function ensureShopSettingsRow() {
  // 0005 creates this row, but resetTestDb may not run that migration in older test contexts.
  const db = (env as { DB: D1Database }).DB;
  await db.prepare(`INSERT OR IGNORE INTO shop_settings (id) VALUES (1)`).run().catch(() => {/* already there */});
}

describe('admin discount codes', () => {
  beforeEach(async () => { await resetTestDb(); });

  it('creates a code with valid input', async () => {
    const r = await adminCreateDiscountCode(null, { input: { code: 'spring10', type: 'percent', value: 10 } }, owner());
    expect(r.code).toBe('SPRING10'); // uppercased
    expect(r.usedCount).toBe(0);
  });

  it('rejects bad code format', async () => {
    await expect(
      adminCreateDiscountCode(null, { input: { code: 'a', type: 'percent', value: 10 } }, owner()),
    ).rejects.toThrow(/4-32 chars/);
  });

  it('rejects percent > 100', async () => {
    await expect(
      adminCreateDiscountCode(null, { input: { code: 'OVER', type: 'percent', value: 200 } }, owner()),
    ).rejects.toThrow();
  });

  it('rejects duplicate code', async () => {
    await adminCreateDiscountCode(null, { input: { code: 'DUP10', type: 'percent', value: 10 } }, owner());
    await expect(
      adminCreateDiscountCode(null, { input: { code: 'DUP10', type: 'percent', value: 5 } }, owner()),
    ).rejects.toThrow(/already exists/);
  });

  it('updates value', async () => {
    const c = await adminCreateDiscountCode(null, { input: { code: 'EDIT10', type: 'percent', value: 10 } }, owner());
    const u = await adminUpdateDiscountCode(null, { id: c.id, input: { value: 25 } }, owner());
    expect(u.value).toBe(25);
  });

  it('remove sets expiry in the past', async () => {
    const c = await adminCreateDiscountCode(null, { input: { code: 'GONE10', type: 'percent', value: 10 } }, owner());
    const ok = await adminRemoveDiscountCode(null, { id: c.id }, owner());
    expect(ok).toBe(true);
    const list = await adminListDiscountCodes(null, { active: true }, owner());
    expect(list.find((x) => x.code === 'GONE10')).toBeUndefined();
  });

  it('rejects non-admin', async () => {
    await expect(
      adminCreateDiscountCode(null, { input: { code: 'TEST10', type: 'percent', value: 10 } }, customer()),
    ).rejects.toThrow();
  });
});

describe('shipping methods', () => {
  beforeEach(async () => { await resetTestDb(); });

  it('creates + lists shipping method', async () => {
    const m = await adminCreateShippingMethod(null, {
      input: { name: 'Standard', priceCents: 15000, conditionsJson: '{"country":"PH"}' },
    }, owner());
    expect(m.priceCents).toBe(15000);
    const list = await adminListShippingMethods(null, {}, owner());
    expect(list.length).toBe(1);
  });

  it('rejects invalid JSON conditions', async () => {
    await expect(
      adminCreateShippingMethod(null, { input: { name: 'Bad', priceCents: 100, conditionsJson: 'not-json' } }, owner()),
    ).rejects.toThrow();
  });

  it('selection filters by min_subtotal', () => {
    const methods = [
      { id: 'A', name: 'Std', price_cents: 15000, conditions_json: '{"country":"PH"}', is_active: 1 },
      { id: 'B', name: 'Free over 1k', price_cents: 0, conditions_json: '{"country":"PH","min_subtotal_cents":100000}', is_active: 1 },
    ];
    const small = applicableMethods(methods, { subtotal_cents: 50000, country: 'PH' });
    expect(small.map((m) => m.id)).toEqual(['A']);
    const large = applicableMethods(methods, { subtotal_cents: 150000, country: 'PH' });
    expect(large.map((m) => m.id)).toEqual(['A', 'B']);
  });

  it('selection skips inactive', () => {
    const methods = [
      { id: 'A', name: 'Off', price_cents: 100, conditions_json: null, is_active: 0 },
    ];
    expect(applicableMethods(methods, { subtotal_cents: 100000 }).length).toBe(0);
  });

  it('listApplicableShippingMethods returns active + cart-matching', async () => {
    await adminCreateShippingMethod(null, { input: { name: 'A', priceCents: 100, conditionsJson: '{"country":"PH"}' } }, owner());
    // No cart for sessionToken='no-cart' → subtotal=0; PH method matches.
    const result = await listApplicableShippingMethods(null, { sessionToken: 'no-cart' }, buildCtx());
    expect(result.length).toBe(1);
  });

  it('update + remove', async () => {
    const m = await adminCreateShippingMethod(null, { input: { name: 'X', priceCents: 100 } }, owner());
    const u = await adminUpdateShippingMethod(null, { id: m.id, input: { priceCents: 200 } }, owner());
    expect(u.priceCents).toBe(200);
    const ok = await adminRemoveShippingMethod(null, { id: m.id }, owner());
    expect(ok).toBe(true);
    const list = await adminListShippingMethods(null, {}, owner());
    expect(list.find((x) => x.id === m.id)?.isActive).toBe(false);
  });
});

describe('shop settings', () => {
  beforeEach(async () => {
    await resetTestDb();
    await ensureShopSettingsRow();
  });

  it('returns defaults', async () => {
    const s = await getShopSettings(null, {}, buildCtx());
    expect(s.taxRateBps).toBeDefined();
    // 0008 migration flips the legacy 'PHP' default to 'USD'.
    expect(s.currency).toBe('USD');
  });

  it('OWNER can update', async () => {
    const s = await adminUpdateShopSettings(null, { input: { taxRateBps: 1500, themePrimary: '#000000' } }, owner());
    expect(s.taxRateBps).toBe(1500);
    expect(s.themePrimary).toBe('#000000');
  });

  it('STAFF cannot update', async () => {
    await expect(
      adminUpdateShopSettings(null, { input: { taxRateBps: 1500 } }, staff()),
    ).rejects.toThrow();
  });

  it('rejects out-of-range tax rate', async () => {
    await expect(
      adminUpdateShopSettings(null, { input: { taxRateBps: 99999 } }, owner()),
    ).rejects.toThrow();
  });

  it('rejects bad TTL', async () => {
    await expect(
      adminUpdateShopSettings(null, { input: { inventoryReservationTtlSeconds: 30 } }, owner()),
    ).rejects.toThrow();
  });

  it('rejects bad hex colour', async () => {
    await expect(
      adminUpdateShopSettings(null, { input: { themePrimary: 'not-a-color' } }, owner()),
    ).rejects.toThrow();
  });
});
