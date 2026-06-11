import { describe, it, expect, beforeEach } from 'vitest';
import { env } from 'cloudflare:test';
import listMyAddresses from '../../resolvers/list-my-addresses';
import createAddress from '../../resolvers/create-address';
import updateAddress from '../../resolvers/update-address';
import removeAddress from '../../resolvers/remove-address';
import { resetTestDb } from '../../lib/test/setup-db';
import { buildCtx } from '../../lib/test/build-ctx';

const USER = 'USR-RH-CUSTOMER-001';

async function seedUser() {
  const db = (env as { DB: D1Database }).DB;
  await db.prepare(`INSERT OR IGNORE INTO tenants (tenant_id, preferred_tenant_id, display_name, is_active, created_at, updated_at) VALUES ('TENANT-RESOHAUS', 'TENANT-RESOHAUS', 'Resohaus', 1, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')`).run();
  await db.prepare(`INSERT OR IGNORE INTO users (id, tenant_id, email) VALUES (?, 'TENANT-RESOHAUS', 'cust@example.com')`).bind(USER).run();
}

const ctx = () => buildCtx({ userId: USER });

describe('customer addresses', () => {
  beforeEach(async () => {
    await resetTestDb();
    await seedUser();
  });

  it('first address auto-becomes default', async () => {
    const a = await createAddress(
      null,
      { input: { kind: 'shipping', line1: '1 Main', city: 'Manila', postal: '1000', country: 'PH' } },
      ctx(),
    );
    expect(a.isDefault).toBe(true);
  });

  it('second address default flag respects input', async () => {
    await createAddress(null, { input: { kind: 'shipping', line1: 'A', city: 'M', postal: '1', country: 'PH' } }, ctx());
    const b = await createAddress(null, { input: { kind: 'shipping', line1: 'B', city: 'M', postal: '1', country: 'PH', isDefault: false } }, ctx());
    expect(b.isDefault).toBe(false);
  });

  it('setting an address default clears others of same kind', async () => {
    const a = await createAddress(null, { input: { kind: 'shipping', line1: 'A', city: 'M', postal: '1', country: 'PH' } }, ctx());
    const b = await createAddress(null, { input: { kind: 'shipping', line1: 'B', city: 'M', postal: '1', country: 'PH' } }, ctx());
    await updateAddress(null, { id: b.id, input: { isDefault: true } }, ctx());
    const list = await listMyAddresses(null, {}, ctx());
    const aFresh = list.find((x) => x.id === a.id);
    const bFresh = list.find((x) => x.id === b.id);
    expect(aFresh?.isDefault).toBe(false);
    expect(bFresh?.isDefault).toBe(true);
  });

  it('deleting default promotes another', async () => {
    const a = await createAddress(null, { input: { kind: 'shipping', line1: 'A', city: 'M', postal: '1', country: 'PH' } }, ctx());
    await createAddress(null, { input: { kind: 'shipping', line1: 'B', city: 'M', postal: '1', country: 'PH' } }, ctx());
    await removeAddress(null, { id: a.id }, ctx());
    const list = await listMyAddresses(null, {}, ctx());
    expect(list.length).toBe(1);
    expect(list[0].isDefault).toBe(true);
  });

  it('rejects unauthenticated for list', async () => {
    await expect(listMyAddresses(null, {}, buildCtx({ userId: '' }))).rejects.toThrow(/Authentication/);
  });
});
