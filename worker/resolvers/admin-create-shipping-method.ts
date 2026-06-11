import type { ResolverContext } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';

interface Input {
  name: string;
  priceCents: number;
  conditionsJson?: string | null;
  isActive?: boolean | null;
}

export default async function adminCreateShippingMethod(
  _parent: unknown,
  args: { input: Input },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);
  if (!args.input.name) throw new Error('Name is required');
  if (args.input.priceCents < 0) throw new Error('Price cannot be negative');
  if (args.input.conditionsJson) {
    try { JSON.parse(args.input.conditionsJson); } catch { throw new Error('conditionsJson is not valid JSON'); }
  }
  const id = `SHP-${crypto.randomUUID().slice(0, 8)}`;
  await ctx.db
    .prepare(
      `INSERT INTO shipping_methods (id, tenant_id, name, price_cents, conditions_json, is_active)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(id, auth.tenantId, args.input.name, args.input.priceCents, args.input.conditionsJson ?? null, args.input.isActive === false ? 0 : 1)
    .run();
  return {
    id,
    name: args.input.name,
    priceCents: args.input.priceCents,
    conditions: args.input.conditionsJson ?? null,
    isActive: args.input.isActive !== false,
  };
}
