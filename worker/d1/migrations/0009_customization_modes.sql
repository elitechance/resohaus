-- 0009_customization_modes.sql
-- Split the single is_customizable flag into two granular toggles so admins
-- can pick text-only, photo-only, or both. is_customizable stays as a legacy
-- column so existing reads/writes keep working; new code derives it from the
-- two granular flags.

ALTER TABLE products ADD COLUMN customization_text_enabled INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN customization_photo_enabled INTEGER NOT NULL DEFAULT 0;

-- Backfill: any product currently flagged customizable gets both modes on.
UPDATE products
   SET customization_text_enabled = 1,
       customization_photo_enabled = 1
 WHERE is_customizable = 1;
