-- 0004_orders.sql — extend phase 2's minimal orders schema for fulfilment

-- D1 doesn't support ADD COLUMN with FK constraints in all cases; we keep
-- shipping_address_id as a plain TEXT (looked up explicitly) plus the existing
-- shipping_address_json snapshot for history.

ALTER TABLE orders ADD COLUMN shipping_address_id TEXT;
ALTER TABLE orders ADD COLUMN billing_address_id TEXT;

CREATE INDEX IF NOT EXISTS idx_orders_shipping_address ON orders(shipping_address_id);

-- Customer default address backfill (column already exists on customers from phase 2)
-- No-op; here as documentation that we don't add a new column.

-- Helpful indexes for admin order queries
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_addresses_customer_kind ON addresses(customer_id, kind);
