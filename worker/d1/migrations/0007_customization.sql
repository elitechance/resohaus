-- 0007_customization.sql
-- Adds the "customizable products" feature: an admin flag on products,
-- and per-line customer customization (free text + 1 photo) on cart_items
-- and order_items.

ALTER TABLE products ADD COLUMN is_customizable INTEGER NOT NULL DEFAULT 0;

ALTER TABLE cart_items ADD COLUMN customization_text TEXT;
ALTER TABLE cart_items ADD COLUMN customization_photo_asset_id TEXT;

ALTER TABLE order_items ADD COLUMN customization_text TEXT;
ALTER TABLE order_items ADD COLUMN customization_photo_asset_id TEXT;
