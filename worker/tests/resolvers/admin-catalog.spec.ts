import { describe, it, expect, beforeAll } from 'vitest';
import adminListProducts from '../../resolvers/admin-list-products';
import adminGetProduct from '../../resolvers/admin-get-product';
import adminCreateProduct from '../../resolvers/admin-create-product';
import adminUpdateProduct from '../../resolvers/admin-update-product';
import adminArchiveProduct from '../../resolvers/admin-archive-product';
import adminUpsertVariant from '../../resolvers/admin-upsert-variant';
import adminDeleteVariant from '../../resolvers/admin-delete-variant';
import adminCreateCategory from '../../resolvers/admin-create-category';
import adminUpdateCategory from '../../resolvers/admin-update-category';
import adminDeleteCategory from '../../resolvers/admin-delete-category';
import { resetTestDb } from '../../lib/test/setup-db';
import { seedCatalogFixtures } from '../../lib/test/seed-catalog';
import { buildCtx } from '../../lib/test/build-ctx';

const owner = () => buildCtx({ roles: ['OWNER'] });
const customer = () => buildCtx({ roles: ['CUSTOMER'] });
const noAuth = () => buildCtx({ userId: '', roles: [] });

describe('admin catalog resolvers — auth', () => {
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
  });

  it('rejects unauthenticated', async () => {
    await expect(adminListProducts(null, {}, noAuth())).rejects.toThrow(/Authentication/);
  });

  it('rejects CUSTOMER role', async () => {
    await expect(adminListProducts(null, {}, customer())).rejects.toThrow(/Requires/);
  });

  it('allows OWNER', async () => {
    const list = await adminListProducts(null, {}, owner());
    expect(list.length).toBeGreaterThan(0);
  });
});

describe('adminCreateProduct', () => {
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
  });

  it('creates a product with required fields', async () => {
    const p = await adminCreateProduct(
      null,
      { input: { slug: 'new-thing', name: 'New Thing', basePriceCents: 99900 } },
      owner(),
    );
    expect(p.slug).toBe('new-thing');
    expect(p.basePriceCents).toBe(99900);
    expect(p.status).toBe('draft');
    expect(p.currency).toBe('USD');
  });

  it('rejects duplicate slug', async () => {
    await expect(
      adminCreateProduct(
        null,
        { input: { slug: 'test-tee', name: 'Dup', basePriceCents: 100 } },
        owner(),
      ),
    ).rejects.toThrow(/already taken/);
  });

  it('attaches categories on create', async () => {
    const p = await adminCreateProduct(
      null,
      {
        input: {
          slug: 'with-cats',
          name: 'With Cats',
          basePriceCents: 100,
          categoryIds: ['CAT-APPAREL'],
        },
      },
      owner(),
    );
    expect(p.categories.length).toBe(1);
    expect(p.categories[0].slug).toBe('apparel');
  });

  it('defaults isCustomizable to false', async () => {
    const p = await adminCreateProduct(
      null,
      { input: { slug: 'no-custom', name: 'No Custom', basePriceCents: 100 } },
      owner(),
    );
    expect(p.isCustomizable).toBe(false);
  });

  it('honours isCustomizable=true on create', async () => {
    const p = await adminCreateProduct(
      null,
      { input: { slug: 'custom-keychain', name: 'Custom Keychain', basePriceCents: 100, isCustomizable: true } },
      owner(),
    );
    expect(p.isCustomizable).toBe(true);
  });
});

describe('adminUpdateProduct', () => {
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
  });

  it('partial update — only changed fields touched', async () => {
    const updated = await adminUpdateProduct(
      null,
      { id: 'PRD-1', input: { name: 'Renamed Tee' } },
      owner(),
    );
    expect(updated.name).toBe('Renamed Tee');
    expect(updated.basePriceCents).toBe(50000); // unchanged
    expect(updated.slug).toBe('test-tee'); // unchanged
  });

  it('reassigns categories', async () => {
    const updated = await adminUpdateProduct(
      null,
      { id: 'PRD-2', input: { categoryIds: ['CAT-APPAREL'] } },
      owner(),
    );
    const cats = updated.categories.map((c: { slug: string }) => c.slug);
    expect(cats).toEqual(['apparel']);
  });

  it('toggles isCustomizable on update', async () => {
    const flagged = await adminUpdateProduct(
      null,
      { id: 'PRD-1', input: { isCustomizable: true } },
      owner(),
    );
    expect(flagged.isCustomizable).toBe(true);
    const unflagged = await adminUpdateProduct(
      null,
      { id: 'PRD-1', input: { isCustomizable: false } },
      owner(),
    );
    expect(unflagged.isCustomizable).toBe(false);
  });
});

describe('adminArchiveProduct', () => {
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
  });

  it('flips status to archived', async () => {
    const result = await adminArchiveProduct(null, { id: 'PRD-1' }, owner());
    expect(result.status).toBe('archived');
  });
});

describe('adminUpsertVariant', () => {
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
  });

  it('creates a new variant', async () => {
    const v = await adminUpsertVariant(
      null,
      {
        input: { productId: 'PRD-2', sku: 'CAP-RED', optionLabel: 'Red', priceCents: 30000 },
      },
      owner(),
    );
    expect(v.sku).toBe('CAP-RED');
    expect(v.optionLabel).toBe('Red');
  });

  it('updates an existing variant by (product_id, option_label)', async () => {
    const v = await adminUpsertVariant(
      null,
      {
        input: { productId: 'PRD-1', sku: 'TEE-S-V2', optionLabel: 'Small', priceCents: 51000 },
      },
      owner(),
    );
    expect(v.sku).toBe('TEE-S-V2');
    expect(v.priceCents).toBe(51000);
  });

  it('rejects duplicate SKU across products', async () => {
    await expect(
      adminUpsertVariant(
        null,
        {
          input: {
            productId: 'PRD-2',
            sku: 'TEE-L', // taken by PRD-1's Large variant
            optionLabel: 'Whatever',
            priceCents: 100,
          },
        },
        owner(),
      ),
    ).rejects.toThrow(/already taken/);
  });
});

describe('adminDeleteVariant', () => {
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
  });

  it('deletes a variant', async () => {
    const ok = await adminDeleteVariant(null, { id: 'VAR-1-S' }, owner());
    expect(ok).toBe(true);
  });
});

describe('admin category CRUD', () => {
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
  });

  it('creates a category', async () => {
    const c = await adminCreateCategory(
      null,
      { input: { slug: 'home', name: 'Home', sortOrder: 3 } },
      owner(),
    );
    expect(c.slug).toBe('home');
  });

  it('rejects duplicate category slug', async () => {
    await expect(
      adminCreateCategory(null, { input: { slug: 'apparel', name: 'Dup' } }, owner()),
    ).rejects.toThrow(/already taken/);
  });

  it('updates a category', async () => {
    const c = await adminUpdateCategory(
      null,
      { id: 'CAT-APPAREL', input: { name: 'Apparel & More' } },
      owner(),
    );
    expect(c.name).toBe('Apparel & More');
  });

  it('refuses to delete a category with assigned products', async () => {
    await expect(
      adminDeleteCategory(null, { id: 'CAT-APPAREL' }, owner()),
    ).rejects.toThrow(/still assigned/);
  });

  it('deletes an empty category', async () => {
    // Create a fresh empty category, then delete it
    const c = await adminCreateCategory(
      null,
      { input: { slug: 'empty-cat', name: 'Empty' } },
      owner(),
    );
    const ok = await adminDeleteCategory(null, { id: c.id }, owner());
    expect(ok).toBe(true);
  });
});

describe('adminGetProduct', () => {
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
  });

  it('returns archived products to admin', async () => {
    const p = await adminGetProduct(null, { id: 'PRD-3' }, owner());
    expect(p?.status).toBe('archived');
  });

  it('returns null for unknown id', async () => {
    const p = await adminGetProduct(null, { id: 'PRD-XXXXX' }, owner());
    expect(p).toBeNull();
  });
});
