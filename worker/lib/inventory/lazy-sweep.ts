// Lazy sweep: delete expired reservations and decrement reserved counts.
// Called at the entry of every cart-touching resolver.

export async function lazySweep(db: D1Database, variantIds?: string[]): Promise<void> {
  // Find expired reservations (optionally scoped to a touch set)
  let sql = `SELECT id, variant_id, qty FROM inventory_reservations WHERE expires_at < datetime('now')`;
  const params: unknown[] = [];
  if (variantIds && variantIds.length > 0) {
    const placeholders = variantIds.map(() => '?').join(',');
    sql += ` AND variant_id IN (${placeholders})`;
    params.push(...variantIds);
  }
  const expired = await db
    .prepare(sql)
    .bind(...params)
    .all<{ id: string; variant_id: string; qty: number }>();
  if ((expired.results ?? []).length === 0) return;

  for (const row of expired.results ?? []) {
    await db
      .prepare(
        `UPDATE inventory_levels SET reserved = MAX(0, reserved - ?) WHERE variant_id = ?`,
      )
      .bind(row.qty, row.variant_id)
      .run();
    await db
      .prepare(`DELETE FROM inventory_reservations WHERE id = ?`)
      .bind(row.id)
      .run();
  }
}
