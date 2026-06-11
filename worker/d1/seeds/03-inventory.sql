-- Seed inventory + a starter discount code.

INSERT OR IGNORE INTO discount_codes (id, tenant_id, code, type, value, usage_limit)
VALUES ('DSC-WELCOME10', 'TENANT-RESOHAUS', 'WELCOME10', 'percent', 10, NULL);
