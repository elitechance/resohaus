import type { ResolverContext } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';

interface Input {
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  usageLimit?: number | null;
  expiresAt?: string | null;
}

const CODE_RE = /^[A-Z0-9-]{4,32}$/;

export default async function adminCreateDiscountCode(
  _parent: unknown,
  args: { input: Input },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);

  const code = args.input.code.toUpperCase();
  if (!CODE_RE.test(code)) {
    throw new Error('Code must be 4-32 chars, uppercase alphanumeric or dashes');
  }
  if (!['percent', 'fixed'].includes(args.input.type)) {
    throw new Error('Invalid type');
  }
  if (args.input.value <= 0) throw new Error('Value must be positive');
  if (args.input.type === 'percent' && args.input.value > 100) {
    throw new Error('Percent must be 1-100');
  }
  if (args.input.usageLimit !== null && args.input.usageLimit !== undefined && args.input.usageLimit <= 0) {
    throw new Error('Usage limit must be > 0 or null');
  }

  const dup = await ctx.db
    .prepare(`SELECT id FROM discount_codes WHERE tenant_id = ? AND code = ?`)
    .bind(auth.tenantId, code)
    .first<{ id: string }>();
  if (dup) throw new Error(`Code "${code}" already exists`);

  const id = `DSC-${crypto.randomUUID().slice(0, 8)}`;
  await ctx.db
    .prepare(
      `INSERT INTO discount_codes (id, tenant_id, code, type, value, usage_limit, used_count, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
    )
    .bind(id, auth.tenantId, code, args.input.type, args.input.value, args.input.usageLimit ?? null, args.input.expiresAt ?? null)
    .run();

  return {
    id,
    code,
    type: args.input.type,
    value: args.input.value,
    usageLimit: args.input.usageLimit ?? null,
    usedCount: 0,
    expiresAt: args.input.expiresAt ?? null,
    createdAt: new Date().toISOString(),
  };
}
