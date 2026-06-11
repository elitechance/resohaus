-- Sample product images. Pairs with 05-sample-products.sql.
-- Local dev only: assumes the matching R2 objects have been uploaded to
-- bucket `resohaus-assets-dev` under products/{slug}.jpg.
-- Public URL is built by mapImage() as `/assets/public/<r2_key>?token=<public_token>`.

INSERT OR IGNORE INTO assets (
  id, tenant_id, title, mime_type, status, r2_key, owner_id, entity_refs, tags, share, is_public, public_token, created_at, updated_at
) VALUES
  ('AST-RH-TEE',      'TENANT-RESOHAUS', 'Classic Tee',         'image/jpeg', 'READY', 'products/tee.jpg',      'USR-RH-OWNER-001', '[]', '[]', '{}', 1, 'tok-tee-public-dev',      '2026-05-06T00:00:00Z', '2026-05-06T00:00:00Z'),
  ('AST-RH-TOTE',     'TENANT-RESOHAUS', 'Canvas Tote',         'image/jpeg', 'READY', 'products/tote.jpg',     'USR-RH-OWNER-001', '[]', '[]', '{}', 1, 'tok-tote-public-dev',     '2026-05-06T00:00:00Z', '2026-05-06T00:00:00Z'),
  ('AST-RH-MUG',      'TENANT-RESOHAUS', 'Enamel Mug',          'image/jpeg', 'READY', 'products/mug.jpg',      'USR-RH-OWNER-001', '[]', '[]', '{}', 1, 'tok-mug-public-dev',      '2026-05-06T00:00:00Z', '2026-05-06T00:00:00Z'),
  ('AST-RH-NOTEBOOK', 'TENANT-RESOHAUS', 'Softcover Notebook',  'image/jpeg', 'READY', 'products/notebook.jpg', 'USR-RH-OWNER-001', '[]', '[]', '{}', 1, 'tok-notebook-public-dev', '2026-05-06T00:00:00Z', '2026-05-06T00:00:00Z');

INSERT OR IGNORE INTO product_images (id, product_id, asset_id, alt_text, position) VALUES
  ('PIMG-RH-TEE',      'PROD-RH-TEE',      'AST-RH-TEE',      'Classic Tee',         0),
  ('PIMG-RH-TOTE',     'PROD-RH-TOTE',     'AST-RH-TOTE',     'Canvas Tote',         0),
  ('PIMG-RH-MUG',      'PROD-RH-MUG',      'AST-RH-MUG',      'Enamel Mug',          0),
  ('PIMG-RH-NOTEBOOK', 'PROD-RH-NOTEBOOK', 'AST-RH-NOTEBOOK', 'Softcover Notebook',  0);
