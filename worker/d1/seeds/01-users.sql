-- Resohaus dev users — password 'lokal-dev' for both.
-- PBKDF2 hashes copied from marketplace's seed (same algo, same password).

INSERT OR IGNORE INTO users (id, tenant_id, email, display_name, password_hash, status, created_at, updated_at)
VALUES (
  'USR-RH-OWNER-001',
  'TENANT-RESOHAUS',
  'owner@resohaus.dev',
  'Owner',
  '100000:IBuF/QzKvO+aMH55UkiDWQ==:HSYs4/lgjar44XDrneYSJ6g2M1KJyYPwDdHguYidhH4=',
  'active',
  '2026-05-05T00:00:00Z',
  '2026-05-05T00:00:00Z'
);

INSERT OR IGNORE INTO role_assignments (id, tenant_id, user_id, roles, created_at, updated_at)
VALUES (
  'RA-RH-OWNER-001',
  'TENANT-RESOHAUS',
  'USR-RH-OWNER-001',
  '["OWNER"]',
  '2026-05-05T00:00:00Z',
  '2026-05-05T00:00:00Z'
);

INSERT OR IGNORE INTO users (id, tenant_id, email, display_name, password_hash, status, created_at, updated_at)
VALUES (
  'USR-RH-CUSTOMER-001',
  'TENANT-RESOHAUS',
  'customer@resohaus.dev',
  'Customer',
  '100000:yIY48D7fNta1BYMnpuiTQA==:Swns+Ptj5vOkPBBwZ+TW1cIttwpECBftXtIjSE2kyi8=',
  'active',
  '2026-05-05T00:00:00Z',
  '2026-05-05T00:00:00Z'
);

INSERT OR IGNORE INTO role_assignments (id, tenant_id, user_id, roles, created_at, updated_at)
VALUES (
  'RA-RH-CUSTOMER-001',
  'TENANT-RESOHAUS',
  'USR-RH-CUSTOMER-001',
  '["CUSTOMER"]',
  '2026-05-05T00:00:00Z',
  '2026-05-05T00:00:00Z'
);
