import type { ResolverContext } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';

interface Input {
  name?: string;
  priceCents?: number;
  conditionsJson?: string | null;
  isActive?: boolean;
}

export default async function adminUpdateShippingMethod(
  _parent: unknown,
  args: { id: string; input: Input },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);
  const existing = await ctx.db
    .prepare(`SELECT * FROM shipping_methods WHERE id = ? AND tenant_id = ?`)
    .bind(args.id, auth.tenantId)
    .first<{ id: string; name: string; price_cents: number; conditions_json: string | null; is_active: number }>();
  if (!existing) throw new Error('Shipping method not found');

  const sets: string[] = [];
  const params: unknown[] = [];
  if (args.input.name !== undefined) { sets.push('name = ?'); params.push(args.input.name); }
  if (args.input.priceCents !== undefined) {
    if (args.input.priceCents < 0) throw new Error('Price cannot be negative');
    sets.push('price_cents = ?'); params.push(args.input.priceCents);
  }
  if (args.input.conditionsJson !== undefined) {
    if (args.input.conditionsJson) {
      try { JSON.parse(args.input.conditionsJson); } catch { throw new Error('Invalid JSON'); }
    }
    sets.push('conditions_json = ?'); params.push(args.input.conditionsJson);
  }
  if (args.input.isActive !== undefined) { sets.push('is_active = ?'); params.push(args.input.isActive ? 1 : 0); }
  if (sets.length === 0) {
    return mapRow(existing);
  }
  sets.push('updated_at = ?');
  params.push(new Date().toISOString());
  params.push(args.id);
  await ctx.db.prepare(`UPDATE shipping_methods SET ${sets.join(', ')} WHERE id = ?`).bind(...params).run();
  const fresh = await ctx.db.prepare(`SELECT * FROM shipping_methods WHERE id = ?`).bind(args.id).first<typeof existing>();
  return mapRow(fresh!);
}

function mapRow(r: { id: string; name: string; price_cents: number; conditions_json: string | null; is_active: number }) {
  return {
    id: r.id, name: r.name, priceCents: r.price_cents, conditions: r.conditions_json, isActive: r.is_active === 1,
  };
}
