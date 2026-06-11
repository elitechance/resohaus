// Small fixture: a tenant + 3 products in 2 categories with variants.

import { env } from 'cloudflare:test';

const TENANT = 'TENANT-RESOHAUS';
const NOW = '2026-05-05T00:00:00Z';

export async function seedCatalogFixtures(): Promise<void> {
  const db = (env as { DB: D1Database }).DB;

  await db
    .prepare(
      `INSERT OR IGNORE INTO tenants (tenant_id, preferred_tenant_id, display_name, is_active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)`,
    )
    .bind(TENANT, TENANT, 'Resohaus', NOW, NOW)
    .run();

  // Categories
  await db.batch([
    db
      .prepare(`INSERT OR IGNORE INTO product_categories (id, tenant_id, slug, name, sort_order) VALUES (?, ?, ?, ?, ?)`)
      .bind('CAT-APPAREL', TENANT, 'apparel', 'Apparel', 1),
    db
      .prepare(`INSERT OR IGNORE INTO product_categories (id, tenant_id, slug, name, sort_order) VALUES (?, ?, ?, ?, ?)`)
      .bind('CAT-ACC', TENANT, 'accessories', 'Accessories', 2),
  ]);

  // Products
  await db.batch([
    db
      .prepare(
        `INSERT OR IGNORE INTO products (id, tenant_id, slug, name, tagline, description, status, base_price_cents, currency, is_tax_exempt, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind('PRD-1', TENANT, 'test-tee', 'Test Tee', 'A simple tee', 'Soft cotton tee.', 'active', 50000, 'PHP', 0, NOW, NOW),
    db
      .prepare(
        `INSERT OR IGNORE INTO products (id, tenant_id, slug, name, tagline, description, status, base_price_cents, currency, is_tax_exempt, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind('PRD-2', TENANT, 'cap', 'Cap', 'Snapback', 'Black snapback cap.', 'active', 30000, 'PHP', 0, NOW, NOW),
    db
      .prepare(
        `INSERT OR IGNORE INTO products (id, tenant_id, slug, name, tagline, description, status, base_price_cents, currency, is_tax_exempt, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind('PRD-3', TENANT, 'old-tote', 'Old Tote', null, null, 'archived', 20000, 'PHP', 0, NOW, NOW),
  ]);

  // Variants
  await db.batch([
    db
      .prepare(`INSERT OR IGNORE INTO product_variants (id, product_id, sku, option_label, price_cents) VALUES (?, ?, ?, ?, ?)`)
      .bind('VAR-1-S', 'PRD-1', 'TEE-S', 'Small', 50000),
    db
      .prepare(`INSERT OR IGNORE INTO product_variants (id, product_id, sku, option_label, price_cents) VALUES (?, ?, ?, ?, ?)`)
      .bind('VAR-1-L', 'PRD-1', 'TEE-L', 'Large', 52000),
  ]);

  // Category assignments
  await db.batch([
    db
      .prepare(`INSERT OR IGNORE INTO product_category_assignments (product_id, category_id) VALUES (?, ?)`)
      .bind('PRD-1', 'CAT-APPAREL'),
    db
      .prepare(`INSERT OR IGNORE INTO product_category_assignments (product_id, category_id) VALUES (?, ?)`)
      .bind('PRD-2', 'CAT-ACC'),
  ]);
}

/**
 * Optional helper for cart/order tests that need a customizable product.
 * Adds PRD-4 'custom-keychain' (is_customizable=1) with one variant + stock.
 * Call AFTER seedCatalogFixtures + seedInventoryFixtures.
 */
export async function seedCustomizableFixture(): Promise<void> {
  const db = (env as { DB: D1Database }).DB;
  const NOW = '2026-05-05T00:00:00Z';
  await db
    .prepare(
      `INSERT OR IGNORE INTO products (id, tenant_id, slug, name, tagline, description, status, base_price_cents, currency, is_tax_exempt, is_customizable, customization_text_enabled, customization_photo_enabled, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    // PRD-4 has BOTH text + photo customization on; specs needing the granular
    // distinction set up separate fixtures inline.
    .bind('PRD-4', TENANT, 'custom-keychain', 'Custom Keychain', 'Personalised', 'A keychain with your custom text.', 'active', 25000, 'USD', 0, 1, 1, 1, NOW, NOW)
    .run();
  await db
    .prepare(`INSERT OR IGNORE INTO product_variants (id, product_id, sku, option_label, price_cents) VALUES (?, ?, ?, ?, ?)`)
    .bind('VAR-4-DEFAULT', 'PRD-4', 'KEY-DEFAULT', 'Default', 25000)
    .run();
  await db
    .prepare(`INSERT OR IGNORE INTO inventory_levels (variant_id, on_hand, reserved) VALUES (?, ?, 0)`)
    .bind('VAR-4-DEFAULT', 100)
    .run();
}
