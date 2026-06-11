// Seed inventory_levels for the catalog fixtures + a discount code.

import { env } from 'cloudflare:test';

export async function seedInventoryFixtures(opts?: { onHand?: number }): Promise<void> {
  const db = (env as { DB: D1Database }).DB;
  const onHand = opts?.onHand ?? 100;

  await db.batch([
    db.prepare(`INSERT OR IGNORE INTO inventory_levels (variant_id, on_hand, reserved) VALUES (?, ?, 0)`).bind('VAR-1-S', onHand),
    db.prepare(`INSERT OR IGNORE INTO inventory_levels (variant_id, on_hand, reserved) VALUES (?, ?, 0)`).bind('VAR-1-L', onHand),
  ]);

  await db
    .prepare(
      `INSERT OR IGNORE INTO discount_codes (id, tenant_id, code, type, value, usage_limit) VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind('DSC-WELCOME10', 'TENANT-RESOHAUS', 'WELCOME10', 'percent', 10, null)
    .run();
}
