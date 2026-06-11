-- 0012_category_image.sql
-- Per-category cover image so the storefront landing can render a category grid
-- (Sundae School-style). Nullable; storefront falls back to the first product
-- image in the category, then to a CSS placeholder.

ALTER TABLE product_categories ADD COLUMN image_url TEXT;
