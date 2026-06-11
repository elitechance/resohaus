import { describe, it, expect, beforeAll } from 'vitest';
import listCategories from '../../resolvers/list-categories';
import { resetTestDb } from '../../lib/test/setup-db';
import { seedCatalogFixtures } from '../../lib/test/seed-catalog';
import { buildCtx } from '../../lib/test/build-ctx';

describe('Query.listCategories', () => {
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
  });

  it('returns categories ordered by sort_order', async () => {
    const cats = await listCategories(null, {}, buildCtx());
    expect(cats.length).toBe(2);
    expect(cats[0].slug).toBe('apparel');
    expect(cats[1].slug).toBe('accessories');
  });
});
