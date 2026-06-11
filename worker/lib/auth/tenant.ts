// Single-tenant fallback: unauthenticated callers default to the shop's tenant id.
// Multi-tenant projects would resolve from subdomain or header instead.

import type { ResolverContext } from '../types';

export const DEFAULT_TENANT_ID = 'TENANT-RESOHAUS';

export function resolveTenantId(ctx: ResolverContext): string {
  return ctx.auth.tenantId ?? DEFAULT_TENANT_ID;
}
