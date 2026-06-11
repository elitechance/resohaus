-- 0013_align_tenants_schema.sql
-- Align Resohaus's `tenants` table with the canonical Marketplace + Oculus shape:
--   * rename `name` -> `display_name`
--   * add `is_active INTEGER NOT NULL DEFAULT 1`
--   * make `preferred_tenant_id` NOT NULL UNIQUE (was nullable, no UNIQUE)
--
-- SQLite cannot add UNIQUE via ALTER, so we rebuild the table.
--
-- Strategy: create a temporary `tenants_new` with the canonical shape, copy
-- data over, drop the old `tenants`, then rename `tenants_new` to `tenants`.
-- We use this order (instead of the simpler RENAME-old-to-old + CREATE-new
-- dance) because SQLite ALTER TABLE RENAME rewrites FOREIGN KEY references
-- in other tables to point at the renamed table name. With FK rewriting in
-- play, after a `RENAME tenants TO tenants_old` followed by `DROP TABLE
-- tenants_old`, the FKs in products/orders/etc. are left pointing at a
-- non-existent table and subsequent DML against those tables fails with
-- "no such table: main.tenants_old". The create-new-then-rename order
-- below avoids that because we never rename the original `tenants` away.
-- Existing rows with NULL `preferred_tenant_id` are backfilled with
-- `tenant_id` via COALESCE so the new NOT NULL constraint passes.
-- is_active defaults to 1 for all migrated rows.

CREATE TABLE tenants_new (
  tenant_id TEXT PRIMARY KEY,
  preferred_tenant_id TEXT NOT NULL UNIQUE,
  display_name TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

INSERT INTO tenants_new (tenant_id, preferred_tenant_id, display_name, is_active, created_at, updated_at)
SELECT
  tenant_id,
  COALESCE(preferred_tenant_id, tenant_id),
  name,
  1,
  created_at,
  updated_at
FROM tenants;

DROP TABLE tenants;

ALTER TABLE tenants_new RENAME TO tenants;
