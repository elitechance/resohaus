-- 0010_social_links.sql
-- Add Instagram, TikTok, X (Twitter) handle URLs to shop_settings so the
-- storefront footer can render social links. All nullable — empty string or
-- NULL means "don't render that link".

ALTER TABLE shop_settings ADD COLUMN social_instagram TEXT;
ALTER TABLE shop_settings ADD COLUMN social_tiktok TEXT;
ALTER TABLE shop_settings ADD COLUMN social_x TEXT;
