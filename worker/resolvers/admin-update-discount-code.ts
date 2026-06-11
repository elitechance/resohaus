import type { ResolverContext } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';

interface Input {
  value?: number;
  usageLimit?: number | null;
  expiresAt?: string | null;
}

export default async function adminUpdateDiscountCode(
  _parent: unknown,
  args: { id: string; input: Input },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);
  const existing = await ctx.db
    .prepare(`SELECT * FROM discount_codes WHERE id = ? AND tenant_id = ?`)
    .bind(args.id, auth.tenantId)
    .first<{
      id: string;
      code: string;
      type: string;
      value: number;
      usage_limit: number | null;
      used_count: number;
      expires_at: string | null;
      created_at: string;
    }>();
  if (!existing) throw new Error('Discount code not found');

  const sets: string[] = [];
  const params: unknown[] = [];
  if (args.input.value !== undefined) {
    if (args.input.value <= 0) throw new Error('Value must be positive');
    sets.push('value = ?');
    params.push(args.input.value);
  }
  if (args.input.usageLimit !== undefined) {
    sets.push('usage_limit = ?');
    params.push(args.input.usageLimit);
  }
  if (args.input.expiresAt !== undefined) {
    sets.push('expires_at = ?');
    params.push(args.input.expiresAt);
  }
  if (sets.length === 0) {
    return mapRow(existing);
  }
  params.push(args.id);
  await ctx.db
    .prepare(`UPDATE discount_codes SET ${sets.join(', ')} WHERE id = ?`)
    .bind(...params)
    .run();
  const fresh = await ctx.db
    .prepare(`SELECT * FROM discount_codes WHERE id = ?`)
    .bind(args.id)
    .first<typeof existing>();
  return mapRow(fresh!);
}

function mapRow(r: {
  id: string;
  code: string;
  type: string;
  value: number;
  usage_limit: number | null;
  used_count: number;
  expires_at: string | null;
  created_at: string;
}) {
  return {
    id: r.id,
    code: r.code,
    type: r.type,
    value: r.value,
    usageLimit: r.usage_limit,
    usedCount: r.used_count,
    expiresAt: r.expires_at,
    createdAt: r.created_at,
  };
}
