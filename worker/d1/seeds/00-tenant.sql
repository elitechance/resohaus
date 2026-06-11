-- Default tenant for the single-instance internal app.
-- Schema (post-0013): tenant_id, preferred_tenant_id (NOT NULL UNIQUE), display_name,
-- is_active, created_at, updated_at.
INSERT OR IGNORE INTO tenants (
  tenant_id,
  preferred_tenant_id,
  display_name,
  is_active,
  created_at,
  updated_at
)
VALUES (
  'TENANT-RESOHAUS',
  'TENANT-RESOHAUS',
  'Resohaus',
  1,
  '2026-01-01T00:00:00Z',
  '2026-01-01T00:00:00Z'
);
