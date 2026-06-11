-- 0011_hero.sql
-- Add admin-customizable hero (splash) for the storefront catalog page. All
-- nullable; the products page falls back to picsum + brand copy when blank so
-- existing tenants that don't fill these in still get a reasonable header.

ALTER TABLE shop_settings ADD COLUMN hero_image_url TEXT;
ALTER TABLE shop_settings ADD COLUMN hero_title TEXT;
ALTER TABLE shop_settings ADD COLUMN hero_tagline TEXT;
