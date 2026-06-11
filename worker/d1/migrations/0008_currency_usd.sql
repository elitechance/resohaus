-- 0008_currency_usd.sql
-- Switch the shop's display currency from PHP to USD across all live rows.
-- Idempotent + tenant-guarded: only flips rows still on the legacy 'PHP' value;
-- already-USD rows and any other intentional currency stay untouched.

UPDATE shop_settings
   SET currency   = 'USD',
       updated_at = datetime('now')
 WHERE id = 1
   AND currency = 'PHP';

UPDATE products
   SET currency   = 'USD',
       updated_at = datetime('now')
 WHERE tenant_id = 'TENANT-RESOHAUS'
   AND currency = 'PHP';

UPDATE carts
   SET currency = 'USD'
 WHERE tenant_id = 'TENANT-RESOHAUS'
   AND currency = 'PHP'
   AND status = 'open'; -- leave converted/abandoned snapshots untouched

UPDATE orders
   SET currency = 'USD'
 WHERE tenant_id = 'TENANT-RESOHAUS'
   AND currency = 'PHP'
   AND status IN ('pending', 'paid'); -- leave shipped/delivered snapshots untouched
