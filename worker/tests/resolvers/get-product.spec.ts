import { describe, it, expect, beforeAll } from 'vitest';
import getProduct from '../../resolvers/get-product';
import { resetTestDb } from '../../lib/test/setup-db';
import { seedCatalogFixtures } from '../../lib/test/seed-catalog';
import { buildCtx } from '../../lib/test/build-ctx';

describe('Query.getProduct', () => {
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
  });

  it('returns active product to non-admin', async () => {
    const p = await getProduct(null, { slug: 'test-tee' }, buildCtx());
    expect(p).not.toBeNull();
    expect(p?.name).toBe('Test Tee');
    expect(p?.basePriceCents).toBe(50000);
    expect(p?.variants.length).toBe(2);
  });

  it('returns null for archived product to non-admin', async () => {
    const p = await getProduct(null, { slug: 'old-tote' }, buildCtx());
    expect(p).toBeNull();
  });

  it('returns archived product to OWNER', async () => {
    const p = await getProduct(null, { slug: 'old-tote' }, buildCtx({ roles: ['OWNER'] }));
    expect(p).not.toBeNull();
    expect(p?.status).toBe('archived');
  });

  it('returns null for non-existent slug', async () => {
    const p = await getProduct(null, { slug: 'does-not-exist' }, buildCtx());
    expect(p).toBeNull();
  });
});
