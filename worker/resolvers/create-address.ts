import type { ResolverContext } from '../lib/types';
import { requireAuth } from '../lib/auth/require';
import { getOrCreateCustomer } from '../lib/orders/customer';

interface Input {
  kind: 'shipping' | 'billing';
  line1: string;
  line2?: string | null;
  city: string;
  region?: string | null;
  postal: string;
  country: string;
  isDefault?: boolean | null;
}

export default async function createAddress(
  _parent: unknown,
  args: { input: Input },
  ctx: ResolverContext,
) {
  const auth = requireAuth(ctx);
  // Read user email from the auth row to pass to getOrCreateCustomer
  const user = await ctx.db
    .prepare(`SELECT email FROM users WHERE id = ?`)
    .bind(auth.userId)
    .first<{ email: string }>();
  const email = user?.email ?? '';
  const customerId = await getOrCreateCustomer(ctx.db, auth.tenantId, auth.userId, email);

  const id = `ADR-${crypto.randomUUID().slice(0, 8)}`;
  const isDefault = args.input.isDefault ?? false;

  // First address auto-becomes default
  const count = await ctx.db
    .prepare(`SELECT COUNT(*) as n FROM addresses WHERE customer_id = ? AND kind = ?`)
    .bind(customerId, args.input.kind)
    .first<{ n: number }>();
  const finalIsDefault = (count?.n ?? 0) === 0 ? true : isDefault;

  if (finalIsDefault) {
    // Clear other defaults of this kind
    await ctx.db
      .prepare(`UPDATE addresses SET is_default = 0 WHERE customer_id = ? AND kind = ?`)
      .bind(customerId, args.input.kind)
      .run();
  }

  await ctx.db
    .prepare(
      `INSERT INTO addresses (id, customer_id, kind, line1, line2, city, region, postal, country, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      customerId,
      args.input.kind,
      args.input.line1,
      args.input.line2 ?? null,
      args.input.city,
      args.input.region ?? null,
      args.input.postal,
      args.input.country,
      finalIsDefault ? 1 : 0,
    )
    .run();

  return {
    id,
    customerId,
    kind: args.input.kind,
    line1: args.input.line1,
    line2: args.input.line2 ?? null,
    city: args.input.city,
    region: args.input.region ?? null,
    postal: args.input.postal,
    country: args.input.country,
    isDefault: finalIsDefault,
  };
}
