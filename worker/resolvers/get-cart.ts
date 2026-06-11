import type { ResolverContext } from '../lib/types';
import { lazySweep } from '../lib/inventory/lazy-sweep';
import { loadCartByToken } from '../lib/cart/load-cart';

export default async function getCart(
  _parent: unknown,
  args: { sessionToken: string },
  ctx: ResolverContext,
) {
  await lazySweep(ctx.db);
  return loadCartByToken(ctx.db, args.sessionToken);
}
