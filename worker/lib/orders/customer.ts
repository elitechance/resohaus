// Helper: get-or-create the customers row for the current authenticated user.

import type { D1Database } from '@cloudflare/workers-types';

export async function getOrCreateCustomer(
  db: D1Database,
  tenantId: string,
  userId: string,
  email: string,
): Promise<string> {
  const existing = await db
    .prepare(`SELECT id FROM customers WHERE tenant_id = ? AND user_id = ?`)
    .bind(tenantId, userId)
    .first<{ id: string }>();
  if (existing) return existing.id;
  const id = `CUS-${crypto.randomUUID().slice(0, 8)}`;
  await db
    .prepare(
      `INSERT INTO customers (id, tenant_id, user_id, email) VALUES (?, ?, ?, ?)`,
    )
    .bind(id, tenantId, userId, email)
    .run();
  return id;
}
