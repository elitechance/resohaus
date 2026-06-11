-- Sample products so the storefront has something to show on local dev.
-- 4 active products spanning all 4 starter categories, with 2 variants each
-- and stocked inventory.

INSERT OR IGNORE INTO products (id, tenant_id, slug, name, tagline, description, status, base_price_cents, currency) VALUES
  ('PROD-RH-TEE',      'TENANT-RESOHAUS', 'classic-tee',     'Classic Tee',      'Soft cotton, everyday fit',  'Pre-shrunk 100% cotton crew-neck. Ships in 1-2 days.',                          'active', 79900,  'USD'),
  ('PROD-RH-TOTE',     'TENANT-RESOHAUS', 'canvas-tote',     'Canvas Tote',      'Heavy-duty 12oz canvas',     'Reinforced bottom, leather grip. Holds groceries, gym kit, your laptop, all of it.', 'active', 149900, 'USD'),
  ('PROD-RH-MUG',      'TENANT-RESOHAUS', 'enamel-mug',      'Enamel Mug',       'For coffee, camping, both', 'Lightweight steel core, glossy enamel finish. 350 ml.',                          'active', 49900,  'USD'),
  ('PROD-RH-NOTEBOOK', 'TENANT-RESOHAUS', 'softcover-notebook','Softcover Notebook','120 dot-grid pages',         'Lay-flat binding, FSC paper, elastic band. A5.',                                 'active', 39900,  'USD');

-- Variants — every product has Small/Large (or Black/White) at two price points.
INSERT OR IGNORE INTO product_variants (id, product_id, sku, option_label, price_cents, weight_g) VALUES
  ('VAR-RH-TEE-S',       'PROD-RH-TEE',      'RH-TEE-S',  'Small',  79900,  180),
  ('VAR-RH-TEE-L',       'PROD-RH-TEE',      'RH-TEE-L',  'Large',  79900,  220),
  ('VAR-RH-TOTE-NAT',    'PROD-RH-TOTE',     'RH-TOTE-N', 'Natural',149900, 320),
  ('VAR-RH-TOTE-BLK',    'PROD-RH-TOTE',     'RH-TOTE-B', 'Black',  149900, 320),
  ('VAR-RH-MUG-WHT',     'PROD-RH-MUG',      'RH-MUG-W',  'White',  49900,  180),
  ('VAR-RH-MUG-BLK',     'PROD-RH-MUG',      'RH-MUG-B',  'Black',  54900,  180),
  ('VAR-RH-NOTE-DOT',    'PROD-RH-NOTEBOOK', 'RH-NB-DOT', 'Dot',    39900,  140),
  ('VAR-RH-NOTE-BLANK',  'PROD-RH-NOTEBOOK', 'RH-NB-BLK', 'Blank',  39900,  140);

-- Map products to categories (one each, simple).
INSERT OR IGNORE INTO product_category_assignments (product_id, category_id) VALUES
  ('PROD-RH-TEE',      'CAT-RH-APPAREL'),
  ('PROD-RH-TOTE',     'CAT-RH-ACCESSORIES'),
  ('PROD-RH-MUG',      'CAT-RH-HOME'),
  ('PROD-RH-NOTEBOOK', 'CAT-RH-OTHER');

-- Stock every variant so storefront add-to-cart works without admin intervention.
INSERT OR IGNORE INTO inventory_levels (variant_id, on_hand, reserved) VALUES
  ('VAR-RH-TEE-S',      25, 0),
  ('VAR-RH-TEE-L',      25, 0),
  ('VAR-RH-TOTE-NAT',   12, 0),
  ('VAR-RH-TOTE-BLK',   12, 0),
  ('VAR-RH-MUG-WHT',    40, 0),
  ('VAR-RH-MUG-BLK',    40, 0),
  ('VAR-RH-NOTE-DOT',   60, 0),
  ('VAR-RH-NOTE-BLANK', 60, 0);
