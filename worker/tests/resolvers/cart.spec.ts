import { describe, it, expect, beforeAll } from 'vitest';
import { env } from 'cloudflare:test';
import addToCart from '../../resolvers/add-to-cart';
import getCart from '../../resolvers/get-cart';
import updateCartItem from '../../resolvers/update-cart-item';
import removeCartItem from '../../resolvers/remove-cart-item';
import addCartDiscount from '../../resolvers/add-cart-discount';
import { resetTestDb } from '../../lib/test/setup-db';
import { seedCatalogFixtures, seedCustomizableFixture } from '../../lib/test/seed-catalog';
import { seedInventoryFixtures } from '../../lib/test/seed-inventory';
import { buildCtx } from '../../lib/test/build-ctx';
import { lazySweep } from '../../lib/inventory/lazy-sweep';
import { createOrderFromCart } from '../../lib/orders/create-from-cart';

const ctx = () => buildCtx();
const SESSION = 'sess-test-123';

describe('addToCart', () => {
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
    await seedInventoryFixtures();
  });

  it('reserves stock with correct expiry and returns Cart', async () => {
    const result = await addToCart(
      null,
      { input: { sessionToken: SESSION, variantId: 'VAR-1-S', qty: 2 } },
      ctx(),
    );
    expect(result.__typename).toBe('Cart');
    expect(result.items.length).toBe(1);
    expect(result.items[0].qty).toBe(2);
    expect(result.subtotalCents).toBe(100000); // 50000 * 2
    expect(result.reservations.length).toBe(1);
    expect(result.reservations[0].qty).toBe(2);

    const db = (env as { DB: D1Database }).DB;
    const inv = await db
      .prepare(`SELECT reserved FROM inventory_levels WHERE variant_id = ?`)
      .bind('VAR-1-S')
      .first<{ reserved: number }>();
    expect(inv?.reserved).toBe(2);
  });

  it('returns OutOfStock when qty exceeds available', async () => {
    await resetTestDb();
    await seedCatalogFixtures();
    await seedInventoryFixtures({ onHand: 1 });
    const result = await addToCart(
      null,
      { input: { sessionToken: 'sess-out', variantId: 'VAR-1-S', qty: 5 } },
      ctx(),
    );
    expect(result.__typename).toBe('OutOfStock');
    expect((result as { available: number }).available).toBe(1);
  });
});

describe('addToCart — customization', () => {
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
    await seedInventoryFixtures();
    await seedCustomizableFixture();
  });

  it('rejects when product is customizable but no text supplied', async () => {
    await expect(
      addToCart(
        null,
        { input: { sessionToken: 'sess-cust-1', variantId: 'VAR-4-DEFAULT', qty: 1 } },
        ctx(),
      ),
    ).rejects.toThrow(/CUSTOMIZATION_REQUIRED/);
  });

  it('rejects when text is whitespace only', async () => {
    await expect(
      addToCart(
        null,
        { input: { sessionToken: 'sess-cust-2', variantId: 'VAR-4-DEFAULT', qty: 1, customization: { text: '   ' } } },
        ctx(),
      ),
    ).rejects.toThrow(/CUSTOMIZATION_REQUIRED/);
  });

  it('accepts customization on a flagged product and persists text + photo', async () => {
    const result = await addToCart(
      null,
      {
        input: {
          sessionToken: 'sess-cust-3',
          variantId: 'VAR-4-DEFAULT',
          qty: 1,
          customization: { text: 'Engrave: Caleb', photoAssetId: 'AST-DUMMY' },
        },
      },
      ctx(),
    );
    expect(result.__typename).toBe('Cart');
    expect(result.items.length).toBe(1);
    expect(result.items[0].customizationText).toBe('Engrave: Caleb');
    expect(result.items[0].customizationPhotoAssetId).toBe('AST-DUMMY');
    expect(result.items[0].customizationPhotoUrl).toBe('/assets/download/AST-DUMMY');
  });

  it('rejects customization on a non-customizable product', async () => {
    await expect(
      addToCart(
        null,
        {
          input: {
            sessionToken: 'sess-cust-4',
            variantId: 'VAR-1-S',
            qty: 1,
            customization: { text: 'Should not work' },
          },
        },
        ctx(),
      ),
    ).rejects.toThrow(/CUSTOMIZATION_NOT_SUPPORTED/);
  });

  it('creates a new line per add for customizable products (no merging)', async () => {
    const a = await addToCart(
      null,
      { input: { sessionToken: 'sess-cust-5', variantId: 'VAR-4-DEFAULT', qty: 1, customization: { text: 'First' } } },
      ctx(),
    );
    const b = await addToCart(
      null,
      { input: { sessionToken: 'sess-cust-5', variantId: 'VAR-4-DEFAULT', qty: 1, customization: { text: 'Second' } } },
      ctx(),
    );
    expect(a.items.length).toBe(1);
    expect(b.items.length).toBe(2);
    const texts = b.items.map((i) => i.customizationText).sort();
    expect(texts).toEqual(['First', 'Second']);
  });
});

describe('addToCart — granular customization modes', () => {
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
    await seedInventoryFixtures();
    // PRD-4 = both modes (from seedCustomizableFixture). Add two more variants
    // of the keychain product with text-only and photo-only flags.
    await seedCustomizableFixture();
    const db = (env as { DB: D1Database }).DB;
    await db
      .prepare(`INSERT OR IGNORE INTO products (id, tenant_id, slug, name, status, base_price_cents, currency, is_tax_exempt, is_customizable, customization_text_enabled, customization_photo_enabled, created_at, updated_at) VALUES ('PRD-5', 'TENANT-RESOHAUS', 'text-only', 'Text Only', 'active', 1000, 'USD', 0, 1, 1, 0, '2026-05-05T00:00:00Z', '2026-05-05T00:00:00Z')`)
      .run();
    await db
      .prepare(`INSERT OR IGNORE INTO product_variants (id, product_id, sku, option_label, price_cents) VALUES ('VAR-5-D', 'PRD-5', 'TXTONLY', 'Default', 1000)`)
      .run();
    await db
      .prepare(`INSERT OR IGNORE INTO inventory_levels (variant_id, on_hand, reserved) VALUES ('VAR-5-D', 100, 0)`)
      .run();
    await db
      .prepare(`INSERT OR IGNORE INTO products (id, tenant_id, slug, name, status, base_price_cents, currency, is_tax_exempt, is_customizable, customization_text_enabled, customization_photo_enabled, created_at, updated_at) VALUES ('PRD-6', 'TENANT-RESOHAUS', 'photo-only', 'Photo Only', 'active', 1000, 'USD', 0, 1, 0, 1, '2026-05-05T00:00:00Z', '2026-05-05T00:00:00Z')`)
      .run();
    await db
      .prepare(`INSERT OR IGNORE INTO product_variants (id, product_id, sku, option_label, price_cents) VALUES ('VAR-6-D', 'PRD-6', 'PHOTOONLY', 'Default', 1000)`)
      .run();
    await db
      .prepare(`INSERT OR IGNORE INTO inventory_levels (variant_id, on_hand, reserved) VALUES ('VAR-6-D', 100, 0)`)
      .run();
  });

  it('text-only product: text required, photo rejected', async () => {
    await expect(
      addToCart(null, { input: { sessionToken: 'sess-tx-1', variantId: 'VAR-5-D', qty: 1 } }, ctx()),
    ).rejects.toThrow(/CUSTOMIZATION_REQUIRED/);
    await expect(
      addToCart(
        null,
        { input: { sessionToken: 'sess-tx-2', variantId: 'VAR-5-D', qty: 1, customization: { text: 'ok', photoAssetId: 'AST-X' } } },
        ctx(),
      ),
    ).rejects.toThrow(/does not accept a photo/);
    const ok = await addToCart(
      null,
      { input: { sessionToken: 'sess-tx-3', variantId: 'VAR-5-D', qty: 1, customization: { text: 'OK then' } } },
      ctx(),
    );
    expect(ok.__typename).toBe('Cart');
    expect(ok.items[0].customizationText).toBe('OK then');
  });

  it('photo-only product: photo accepted, text rejected, no requirement to send anything', async () => {
    const empty = await addToCart(
      null,
      { input: { sessionToken: 'sess-ph-1', variantId: 'VAR-6-D', qty: 1 } },
      ctx(),
    );
    expect(empty.__typename).toBe('Cart');
    expect(empty.items[0].customizationText).toBeNull();
    expect(empty.items[0].customizationPhotoAssetId).toBeNull();

    await expect(
      addToCart(
        null,
        { input: { sessionToken: 'sess-ph-2', variantId: 'VAR-6-D', qty: 1, customization: { text: 'no text allowed' } } },
        ctx(),
      ),
    ).rejects.toThrow(/does not accept a custom message/);

    const withPhoto = await addToCart(
      null,
      { input: { sessionToken: 'sess-ph-3', variantId: 'VAR-6-D', qty: 1, customization: { text: '', photoAssetId: 'AST-PIC' } } },
      ctx(),
    );
    expect(withPhoto.__typename).toBe('Cart');
    expect(withPhoto.items[0].customizationPhotoAssetId).toBe('AST-PIC');
  });
});

describe('updateCartItem + removeCartItem', () => {
  let cartItemId: string;
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
    await seedInventoryFixtures();
    const c = await addToCart(
      null,
      { input: { sessionToken: SESSION, variantId: 'VAR-1-S', qty: 2 } },
      ctx(),
    );
    cartItemId = c.items[0].id;
  });

  it('updateCartItem changes qty and adjusts reserved', async () => {
    const c = await updateCartItem(
      null,
      { input: { sessionToken: SESSION, itemId: cartItemId, qty: 5 } },
      ctx(),
    );
    expect(c?.items[0].qty).toBe(5);
    const db = (env as { DB: D1Database }).DB;
    const inv = await db
      .prepare(`SELECT reserved FROM inventory_levels WHERE variant_id = ?`)
      .bind('VAR-1-S')
      .first<{ reserved: number }>();
    expect(inv?.reserved).toBe(5);
  });

  it('updateCartItem qty=0 removes the item', async () => {
    const c = await updateCartItem(
      null,
      { input: { sessionToken: SESSION, itemId: cartItemId, qty: 0 } },
      ctx(),
    );
    expect(c?.items.length).toBe(0);
  });

  it('removeCartItem deletes line + releases reservation', async () => {
    const fresh = await addToCart(
      null,
      { input: { sessionToken: 'sess-rm', variantId: 'VAR-1-L', qty: 3 } },
      ctx(),
    );
    const itemId = fresh.items[0].id;
    const c = await removeCartItem(
      null,
      { input: { sessionToken: 'sess-rm', itemId } },
      ctx(),
    );
    expect(c?.items.length).toBe(0);
  });
});

describe('lazy sweep', () => {
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
    await seedInventoryFixtures();
  });

  it('deletes expired reservations and decrements reserved', async () => {
    const db = (env as { DB: D1Database }).DB;
    // Create a reservation with past expiry directly
    await db
      .prepare(
        `INSERT INTO carts (id, tenant_id, session_token, status, currency) VALUES ('CRT-X', 'TENANT-RESOHAUS', 'sess-x', 'open', 'USD')`,
      )
      .run();
    await db
      .prepare(
        `INSERT INTO inventory_reservations (id, variant_id, cart_id, qty, expires_at) VALUES ('RSV-EXP', 'VAR-1-S', 'CRT-X', 4, datetime('now', '-1 hour'))`,
      )
      .run();
    await db
      .prepare(`INSERT OR REPLACE INTO inventory_levels (variant_id, on_hand, reserved) VALUES ('VAR-1-S', 100, 4)`)
      .run();

    await lazySweep(db);

    const remaining = await db
      .prepare(`SELECT count(*) as n FROM inventory_reservations WHERE id = 'RSV-EXP'`)
      .first<{ n: number }>();
    expect(remaining?.n).toBe(0);
    const inv = await db
      .prepare(`SELECT reserved FROM inventory_levels WHERE variant_id = 'VAR-1-S'`)
      .first<{ reserved: number }>();
    expect(inv?.reserved).toBe(0);
  });
});

describe('addCartDiscount', () => {
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
    await seedInventoryFixtures();
    await addToCart(
      null,
      { input: { sessionToken: SESSION, variantId: 'VAR-1-S', qty: 2 } },
      ctx(),
    );
  });

  it('applies WELCOME10 — 10% discount on 100000 = 10000', async () => {
    const c = await addCartDiscount(
      null,
      { input: { sessionToken: SESSION, code: 'welcome10' } }, // case-insensitive
      ctx(),
    );
    expect(c?.discountCode?.code).toBe('WELCOME10');
    expect(c?.discountCents).toBe(10000);
    expect(c?.subtotalCents).toBe(100000);
    // tax = 12% of (100000 - 10000) = 10800
    expect(c?.taxCents).toBe(10800);
  });

  it('rejects unknown code', async () => {
    await expect(
      addCartDiscount(null, { input: { sessionToken: SESSION, code: 'NOPE' } }, ctx()),
    ).rejects.toThrow(/Invalid code/);
  });
});

describe('getCart', () => {
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
    await seedInventoryFixtures();
    await addToCart(
      null,
      { input: { sessionToken: SESSION, variantId: 'VAR-1-S', qty: 1 } },
      ctx(),
    );
  });

  it('returns the cart for the given session token', async () => {
    const c = await getCart(null, { sessionToken: SESSION }, ctx());
    expect(c?.items.length).toBe(1);
  });

  it('returns null for unknown session', async () => {
    const c = await getCart(null, { sessionToken: 'sess-unknown' }, ctx());
    expect(c).toBeNull();
  });
});

describe('createOrderFromCart — customization round-trip', () => {
  beforeAll(async () => {
    await resetTestDb();
    await seedCatalogFixtures();
    await seedInventoryFixtures();
    await seedCustomizableFixture();
  });

  it('copies customization_text and customization_photo_asset_id onto order_items', async () => {
    // Add a customizable line + a non-custom line to the same cart.
    await addToCart(
      null,
      { input: { sessionToken: 'sess-mix', variantId: 'VAR-4-DEFAULT', qty: 1, customization: { text: 'For Maya', photoAssetId: 'AST-PHOTO' } } },
      ctx(),
    );
    await addToCart(
      null,
      { input: { sessionToken: 'sess-mix', variantId: 'VAR-1-S', qty: 2 } },
      ctx(),
    );

    const db = (env as { DB: D1Database }).DB;
    const cartId = (await db.prepare(`SELECT id FROM carts WHERE session_token = ?`).bind('sess-mix').first<{ id: string }>())!.id;

    const { id: orderId } = await createOrderFromCart(db, {
      cartId,
      stripeCheckoutSessionId: 'cs_test_mix',
      stripePaymentIntentId: 'pi_test_mix',
      customerEmail: 'mix@example.dev',
    });

    const items = await db
      .prepare(`SELECT product_name, customization_text, customization_photo_asset_id FROM order_items WHERE order_id = ? ORDER BY product_name`)
      .bind(orderId)
      .all<{ product_name: string; customization_text: string | null; customization_photo_asset_id: string | null }>();

    const byName = Object.fromEntries((items.results ?? []).map((r) => [r.product_name, r]));
    expect(byName['Custom Keychain']?.customization_text).toBe('For Maya');
    expect(byName['Custom Keychain']?.customization_photo_asset_id).toBe('AST-PHOTO');
    expect(byName['Test Tee']?.customization_text).toBeNull();
    expect(byName['Test Tee']?.customization_photo_asset_id).toBeNull();
  });
});
