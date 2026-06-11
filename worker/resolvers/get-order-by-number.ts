import type { ResolverContext } from '../lib/types';
import { resolveTenantId } from '../lib/auth/tenant';
import { decorateOrder, DbOrderRow } from '../lib/orders/load-order';

export default async function getOrderByNumber(
  _parent: unknown,
  args: { number: string; email?: string | null },
  ctx: ResolverContext,
) {
  const tenantId = resolveTenantId(ctx);
  const row = await ctx.db
    .prepare(`SELECT * FROM orders WHERE tenant_id = ? AND number = ?`)
    .bind(tenantId, args.number)
    .first<DbOrderRow>();
  if (!row) return null;

  // Anti-enumeration: require email match when caller is anonymous, OR fall back to
  // the authenticated customer's email if logged in.
  const isAuth = !!ctx.auth.userId;
  let allowed = false;
  if (isAuth) {
    // If logged in, allow if customer_id matches their customer record OR email matches user
    const customer = await ctx.db
      .prepare(`SELECT id, email FROM customers WHERE tenant_id = ? AND user_id = ?`)
      .bind(tenantId, ctx.auth.userId)
      .first<{ id: string; email: string }>();
    if (customer && (row.customer_id === customer.id || row.customer_email === customer.email)) {
      allowed = true;
    }
  }
  if (!allowed && args.email && row.customer_email && row.customer_email.toLowerCase() === args.email.toLowerCase()) {
    allowed = true;
  }
  if (!allowed) return null;

  return decorateOrder(ctx.db, row);
}
