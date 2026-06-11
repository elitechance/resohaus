import { describe, it, expect, beforeAll } from 'vitest';
import searchProducts from '../../resolvers/search-products';
import { resetTestDb } from '../../lib/test/setup-db';
import { seedCatalogFixtures } from '../../lib/test/seed-catalog';
import { buildCtx } from '../../lib/test/build-ctx';

describe('Query.searchProducts', () => {
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
  });

  it('matches by name', async () => {
    const results = await searchProducts(null, { query: 'tee' }, buildCtx());
    expect(results.length).toBe(1);
    expect(results[0].slug).toBe('test-tee');
  });

  it('matches by description', async () => {
    const results = await searchProducts(null, { query: 'cotton' }, buildCtx());
    expect(results.length).toBe(1);
    expect(results[0].slug).toBe('test-tee');
  });

  it('excludes archived for non-admin', async () => {
    const results = await searchProducts(null, { query: 'tote' }, buildCtx());
    expect(results.length).toBe(0);
  });

  it('still excludes archived for OWNER (search is public-only; admins use adminListProducts for non-active states)', async () => {
    const results = await searchProducts(null, { query: 'tote' }, buildCtx({ roles: ['OWNER'] }));
    expect(results.length).toBe(0);
  });

  it('empty query returns no results', async () => {
    const results = await searchProducts(null, { query: '   ' }, buildCtx());
    expect(results.length).toBe(0);
  });
});
