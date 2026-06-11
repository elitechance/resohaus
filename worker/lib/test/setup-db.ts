// Per-describe D1 reset helper.
// Uses Vite's `import.meta.glob` (eager + raw) to bundle migration SQL into the
// test worker at compile time — `node:fs` isn't usable in the Workers runtime.

import { env, applyD1Migrations } from 'cloudflare:test';

interface D1Migration {
  name: string;
  queries: string[];
}

// Glob the migration SQL files at build time. Keys are paths relative to this file.
const migrationModules = import.meta.glob<string>('../../d1/migrations/*.sql', {
  eager: true,
  query: '?raw',
  import: 'default',
});

function loadMigrations(): D1Migration[] {
  return Object.entries(migrationModules)
    .map(([path, sql]) => {
      const name = path.split('/').pop() ?? path;
      // Strip line-comments (-- ...) so the split-on-semicolon doesn't get confused
      // by comment-only "statements".
      const stripped = sql
        .split('\n')
        .map((line) => {
          const idx = line.indexOf('--');
          return idx >= 0 ? line.slice(0, idx) : line;
        })
        .join('\n');
      const queries = stripped
        .split(';')
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      return { name, queries };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

// Minimal stubs for tables provided by the auth + assets modules at runtime.
// We don't bundle the module SQL (it lives in the lokal CLI source) so tests
// re-create just the columns our resolvers reference. Real auth/assets behavior
// is verified via integration tests against a running simulator (e2e), not unit.
const MODULE_STUB_SQL: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    email TEXT NOT NULL,
    display_name TEXT,
    password_hash TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS role_assignments (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    roles TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS assets (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    title TEXT,
    mime_type TEXT,
    status TEXT NOT NULL DEFAULT 'READY',
    r2_key TEXT NOT NULL,
    is_public INTEGER NOT NULL DEFAULT 0,
    public_token TEXT,
    public_expires_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
];

/**
 * Drop all user tables, re-apply migrations + module-table stubs.
 * Call from beforeAll() in resolver specs (or beforeEach when state isolation matters).
 */
export async function resetTestDb(): Promise<void> {
  const db = (env as { DB: D1Database }).DB;

  // Module stubs (idempotent CREATE TABLE IF NOT EXISTS).
  for (const stmt of MODULE_STUB_SQL) {
    await db.prepare(stmt).run();
  }
  await applyD1Migrations(db, loadMigrations());

  // Truncate user tables in FK-friendly order (children first, parents last).
  const TRUNCATE_ORDER = [
    'order_events',
    'order_items',
    'orders',
    'cart_items',
    'inventory_reservations',
    'inventory_levels',
    'carts',
    'addresses',
    'customers',
    'discount_codes',
    'shipping_methods',
    'product_category_assignments',
    'product_images',
    'product_variants',
    'product_categories',
    'products',
    'stripe_webhook_events',
    'role_assignments',
    'users',
    'assets',
    'tenants',
  ];

  // 1. Truncate user tables (children → parents)
  for (const name of TRUNCATE_ORDER) {
    try {
      await db.prepare(`DELETE FROM ${name}`).run();
    } catch {
      // Table may not exist yet (e.g. before all phase migrations land in this codebase) — ignore.
    }
  }

  // 2. Reset shop_settings singleton (delete + re-insert defaults).
  // Force currency='USD' to mirror the post-0008-migration live state; column
  // default is the legacy 'PHP' from 0005 but production is USD now.
  try {
    await db.prepare(`DELETE FROM shop_settings`).run();
    await db.prepare(`INSERT OR IGNORE INTO shop_settings (id, currency) VALUES (1, 'USD')`).run();
  } catch { /* table may not exist yet */ }

  // 3. Re-seed default tenant so subsequent FK-bearing inserts succeed.
  // Post-0013: tenants has display_name (not name), preferred_tenant_id NOT NULL UNIQUE, is_active.
  await db
    .prepare(
      `INSERT OR IGNORE INTO tenants (tenant_id, preferred_tenant_id, display_name, is_active, created_at, updated_at)
       VALUES ('TENANT-RESOHAUS', 'TENANT-RESOHAUS', 'Resohaus', 1, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')`,
    )
    .run();
}
