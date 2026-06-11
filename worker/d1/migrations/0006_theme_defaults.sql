-- 0006_theme_defaults.sql — option β palette (confirmed 2026-05-07).
-- Idempotent: only overwrites legacy/template values, leaves intentional
-- per-tenant customisations alone.
UPDATE shop_settings
   SET theme_primary = '#6C6C6A',
       theme_bg      = '#FFFFFF',
       theme_surface = '#FFFFFF',
       theme_ink     = '#6C6C6A',
       updated_at    = datetime('now')
 WHERE id = 1
   AND theme_primary IN (
     '#000000', '#111', '#222', '#1976d2', '#111111', '#2b6e54'
   );
