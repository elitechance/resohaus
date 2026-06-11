-- Two starter shipping methods.

INSERT OR IGNORE INTO shipping_methods (id, tenant_id, name, price_cents, conditions_json, is_active)
VALUES
  ('SHP-STD-USD', 'TENANT-RESOHAUS', 'Standard ($15)', 1500, '{}', 1),
  ('SHP-FREE-100', 'TENANT-RESOHAUS', 'Free shipping over $100', 0, '{"min_subtotal_cents":10000}', 1);
