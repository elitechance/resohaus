import { describe, it, expect, beforeAll } from 'vitest';
import { env } from 'cloudflare:test';
import adminAttachProductImage from '../../resolvers/admin-attach-product-image';
import adminDetachProductImage from '../../resolvers/admin-detach-product-image';
import adminReorderProductImages from '../../resolvers/admin-reorder-product-images';
import { resetTestDb } from '../../lib/test/setup-db';
import { seedCatalogFixtures } from '../../lib/test/seed-catalog';
import { buildCtx } from '../../lib/test/build-ctx';

const owner = () => buildCtx({ roles: ['OWNER'] });

async function seedAsset(id: string, status: 'READY' | 'UPLOADING' = 'READY') {
  const db = (env as { DB: D1Database }).DB;
  await db
    .prepare(
      `INSERT INTO assets (id, tenant_id, title, mime_type, status, r2_key, is_public)
       VALUES (?, ?, ?, ?, ?, ?, 0)`,
    )
    .bind(id, 'TENANT-RESOHAUS', 'tee.png', 'image/png', status, `TENANT-RESOHAUS/${id}`)
    .run();
}

describe('adminAttachProductImage', () => {
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
    await seedAsset('AST-1');
    await seedAsset('AST-PROCESSING', 'UPLOADING');
  });

  it('attaches a READY asset, makes it public', async () => {
    const img = await adminAttachProductImage(
      null,
      { input: { productId: 'PRD-1', assetId: 'AST-1', altText: 'Tee' } },
      owner(),
    );
    expect(img.assetId).toBe('AST-1');
    expect(img.altText).toBe('Tee');
    expect(img.position).toBe(0);

    const db = (env as { DB: D1Database }).DB;
    const asset = await db
      .prepare(`SELECT is_public, public_token FROM assets WHERE id = ?`)
      .bind('AST-1')
      .first<{ is_public: number; public_token: string | null }>();
    expect(asset?.is_public).toBe(1);
    expect(asset?.public_token).toBeTruthy();
  });

  it('rejects non-READY asset', async () => {
    await expect(
      adminAttachProductImage(
        null,
        { input: { productId: 'PRD-1', assetId: 'AST-PROCESSING' } },
        owner(),
      ),
    ).rejects.toThrow(/not READY/);
  });

  it('rejects asset from different tenant', async () => {
    const db = (env as { DB: D1Database }).DB;
    await db
      .prepare(
        `INSERT INTO assets (id, tenant_id, title, mime_type, status, r2_key, is_public)
         VALUES (?, ?, ?, ?, ?, ?, 0)`,
      )
      .bind('AST-OTHER', 'TENANT-OTHER', 'foo.png', 'image/png', 'READY', 'OTHER/AST-OTHER')
      .run();
    await expect(
      adminAttachProductImage(
        null,
        { input: { productId: 'PRD-1', assetId: 'AST-OTHER' } },
        owner(),
      ),
    ).rejects.toThrow(/not found/);
  });
});

describe('adminDetachProductImage', () => {
  let attachedId: string;
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
    await seedAsset('AST-D1');
    const img = await adminAttachProductImage(
      null,
      { input: { productId: 'PRD-1', assetId: 'AST-D1' } },
      owner(),
    );
    attachedId = img.id;
  });

  it('removes the row', async () => {
    const ok = await adminDetachProductImage(null, { productImageId: attachedId }, owner());
    expect(ok).toBe(true);
    const db = (env as { DB: D1Database }).DB;
    const row = await db
      .prepare(`SELECT id FROM product_images WHERE id = ?`)
      .bind(attachedId)
      .first();
    expect(row).toBeNull();
  });

  it('with trash=true also marks asset TRASHED', async () => {
    await seedAsset('AST-D2');
    const img = await adminAttachProductImage(
      null,
      { input: { productId: 'PRD-1', assetId: 'AST-D2' } },
      owner(),
    );
    await adminDetachProductImage(
      null,
      { productImageId: img.id, trash: true },
      owner(),
    );
    const db = (env as { DB: D1Database }).DB;
    const asset = await db
      .prepare(`SELECT status FROM assets WHERE id = ?`)
      .bind('AST-D2')
      .first<{ status: string }>();
    expect(asset?.status).toBe('TRASHED');
  });
});

describe('adminReorderProductImages', () => {
  let imgs: { id: string }[] = [];

  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
    await seedAsset('AST-R1');
    await seedAsset('AST-R2');
    await seedAsset('AST-R3');
    const a = await adminAttachProductImage(null, { input: { productId: 'PRD-1', assetId: 'AST-R1' } }, owner());
    const b = await adminAttachProductImage(null, { input: { productId: 'PRD-1', assetId: 'AST-R2' } }, owner());
    const c = await adminAttachProductImage(null, { input: { productId: 'PRD-1', assetId: 'AST-R3' } }, owner());
    imgs = [a, b, c];
  });

  it('rewrites positions in the supplied order', async () => {
    const reversed = [imgs[2].id, imgs[1].id, imgs[0].id];
    const result = await adminReorderProductImages(
      null,
      { productId: 'PRD-1', orderedIds: reversed },
      owner(),
    );
    expect(result.map((r: { id: string }) => r.id)).toEqual(reversed);
    expect(result.map((r: { position: number }) => r.position)).toEqual([0, 1, 2]);
  });
});
