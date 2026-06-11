import type { ResolverContext } from '../lib/types';
import { requireAuth } from '../lib/auth/require';

interface Input {
  kind?: 'shipping' | 'billing';
  line1?: string;
  line2?: string | null;
  city?: string;
  region?: string | null;
  postal?: string;
  country?: string;
  isDefault?: boolean;
}

export default async function updateAddress(
  _parent: unknown,
  args: { id: string; input: Input },
  ctx: ResolverContext,
) {
  const auth = requireAuth(ctx);
  const customer = await ctx.db
    .prepare(`SELECT id FROM customers WHERE tenant_id = ? AND user_id = ?`)
    .bind(auth.tenantId, auth.userId)
    .first<{ id: string }>();
  if (!customer) throw new Error('Address not found');

  const existing = await ctx.db
    .prepare(`SELECT * FROM addresses WHERE id = ? AND customer_id = ?`)
    .bind(args.id, customer.id)
    .first<{
      id: string;
      kind: string;
      line1: string;
      line2: string | null;
      city: string;
      region: string | null;
      postal: string;
      country: string;
      is_default: number;
    }>();
  if (!existing) throw new Error('Address not found');

  // If setting as default, clear others of the same kind
  if (args.input.isDefault === true) {
    await ctx.db
      .prepare(`UPDATE addresses SET is_default = 0 WHERE customer_id = ? AND kind = ?`)
      .bind(customer.id, args.input.kind ?? existing.kind)
      .run();
  }

  const sets: string[] = [];
  const params: unknown[] = [];
  const map: Record<string, [string, unknown]> = {
    kind: ['kind', args.input.kind],
    line1: ['line1', args.input.line1],
    line2: ['line2', args.input.line2],
    city: ['city', args.input.city],
    region: ['region', args.input.region],
    postal: ['postal', args.input.postal],
    country: ['country', args.input.country],
    isDefault: ['is_default', args.input.isDefault === undefined ? undefined : args.input.isDefault ? 1 : 0],
  };
  for (const k of Object.keys(map) as (keyof typeof map)[]) {
    const [col, val] = map[k];
    if (val !== undefined) {
      sets.push(`${col} = ?`);
      params.push(val);
    }
  }
  if (sets.length === 0) {
    return mapAddress(customer.id, existing);
  }
  params.push(args.id);
  await ctx.db
    .prepare(`UPDATE addresses SET ${sets.join(', ')} WHERE id = ?`)
    .bind(...params)
    .run();

  const row = await ctx.db
    .prepare(`SELECT * FROM addresses WHERE id = ?`)
    .bind(args.id)
    .first<{
      id: string;
      kind: string;
      line1: string;
      line2: string | null;
      city: string;
      region: string | null;
      postal: string;
      country: string;
      is_default: number;
    }>();
  return mapAddress(customer.id, row!);
}

function mapAddress(customerId: string, r: {
  id: string;
  kind: string;
  line1: string;
  line2: string | null;
  city: string;
  region: string | null;
  postal: string;
  country: string;
  is_default: number;
}) {
  return {
    id: r.id,
    customerId,
    kind: r.kind,
    line1: r.line1,
    line2: r.line2,
    city: r.city,
    region: r.region,
    postal: r.postal,
    country: r.country,
    isDefault: r.is_default === 1,
  };
}
