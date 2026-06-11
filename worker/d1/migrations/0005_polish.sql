-- 0005_polish.sql — phase 4: shop_settings (singleton), shipping_methods, order-number cursor.

CREATE TABLE IF NOT EXISTS shop_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  shop_name TEXT NOT NULL DEFAULT 'Resohaus',
  currency TEXT NOT NULL DEFAULT 'PHP',
  tax_rate_bps INTEGER NOT NULL DEFAULT 1200,
  inventory_reservation_ttl_seconds INTEGER NOT NULL DEFAULT 1800,
  next_order_seq INTEGER NOT NULL DEFAULT 1,
  logo_asset_id TEXT,
  theme_primary TEXT NOT NULL DEFAULT '#2b6e54',
  theme_bg TEXT NOT NULL DEFAULT '#fafaf7',
  theme_surface TEXT NOT NULL DEFAULT '#ffffff',
  theme_ink TEXT NOT NULL DEFAULT '#1a1a1a',
  support_email TEXT NOT NULL DEFAULT 'support@resohaus.co',
  support_phone TEXT,
  address_line1 TEXT,
  address_line2 TEXT,
  city TEXT,
  region TEXT,
  postal TEXT,
  country TEXT NOT NULL DEFAULT 'PH',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO shop_settings (id) VALUES (1);

CREATE TABLE IF NOT EXISTS shipping_methods (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  name TEXT NOT NULL,
  price_cents INTEGER NOT NULL DEFAULT 0,
  conditions_json TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_shipping_methods_active ON shipping_methods(tenant_id, is_active);

-- Bootstrap next_order_seq from any existing orders (safety for existing DBs).
-- D1's UPDATE with subquery is fine; we extract the numeric suffix.
UPDATE shop_settings
   SET next_order_seq = COALESCE(
     (SELECT MAX(CAST(substr(number, 4) AS INTEGER)) + 1
        FROM orders
       WHERE number LIKE 'RH-%'),
     1
   )
 WHERE id = 1;
