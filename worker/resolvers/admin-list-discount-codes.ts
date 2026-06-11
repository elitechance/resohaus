import type { ResolverContext } from '../lib/types';
import { requireAdmin } from '../lib/auth/require';

export default async function adminListDiscountCodes(
  _parent: unknown,
  args: { active?: boolean | null },
  ctx: ResolverContext,
) {
  const auth = requireAdmin(ctx);
  let sql = `SELECT id, code, type, value, usage_limit, used_count, expires_at, created_at FROM discount_codes WHERE tenant_id = ?`;
  const params: unknown[] = [auth.tenantId];
  if (args.active === true) {
    sql += ` AND (expires_at IS NULL OR expires_at > datetime('now'))`;
  } else if (args.active === false) {
    sql += ` AND expires_at <= datetime('now')`;
  }
  sql += ` ORDER BY created_at DESC`;
  const rows = await ctx.db.prepare(sql).bind(...params).all<{
    id: string;
    code: string;
    type: string;
    value: number;
    usage_limit: number | null;
    used_count: number;
    expires_at: string | null;
    created_at: string;
  }>();
  return (rows.results ?? []).map((r) => ({
    id: r.id,
    code: r.code,
    type: r.type,
    value: r.value,
    usageLimit: r.usage_limit,
    usedCount: r.used_count,
    expiresAt: r.expires_at,
    createdAt: r.created_at,
  }));
}
