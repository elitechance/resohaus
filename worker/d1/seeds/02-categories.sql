-- Starter categories so admin has something to assign products to on day one.

INSERT OR IGNORE INTO product_categories (id, tenant_id, parent_id, slug, name, sort_order) VALUES
  ('CAT-RH-APPAREL',     'TENANT-RESOHAUS', NULL, 'apparel',     'Apparel',     1),
  ('CAT-RH-ACCESSORIES', 'TENANT-RESOHAUS', NULL, 'accessories', 'Accessories', 2),
  ('CAT-RH-HOME',        'TENANT-RESOHAUS', NULL, 'home',        'Home',        3),
  ('CAT-RH-OTHER',       'TENANT-RESOHAUS', NULL, 'other',       'Other',       99);
