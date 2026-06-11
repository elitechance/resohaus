import { describe, it, expect, beforeAll } from 'vitest';
import listProducts from '../../resolvers/list-products';
import { resetTestDb } from '../../lib/test/setup-db';
import { seedCatalogFixtures } from '../../lib/test/seed-catalog';
import { buildCtx } from '../../lib/test/build-ctx';

describe('Query.listProducts', () => {
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
  });

  it('returns only active products for non-admin caller', async () => {
    const products = await listProducts(null, {}, buildCtx());
    const slugs = products.map((p: { slug: string }) => p.slug).sort();
    expect(slugs).toEqual(['cap', 'test-tee']);
  });

  it('returns all statuses for OWNER caller', async () => {
    const products = await listProducts(null, { status: null }, buildCtx({ roles: ['OWNER'] }));
    expect(products.length).toBe(3);
  });

  it('filters by category', async () => {
    const products = await listProducts(null, { categoryId: 'CAT-APPAREL' }, buildCtx());
    expect(products.length).toBe(1);
    expect(products[0].slug).toBe('test-tee');
  });

  it('decorates with variants', async () => {
    const products = await listProducts(null, {}, buildCtx());
    const tee = products.find((p: { slug: string }) => p.slug === 'test-tee');
    expect(tee?.variants.length).toBe(2);
    const labels = tee?.variants.map((v: { optionLabel: string }) => v.optionLabel).sort();
    expect(labels).toEqual(['Large', 'Small']);
  });
});
