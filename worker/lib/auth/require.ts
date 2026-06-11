import type { ResolverContext, AuthContext } from '../types';

export class AuthError extends Error {
  constructor(public code: 'UNAUTHENTICATED' | 'FORBIDDEN', message: string) {
    super(message);
  }
}

export function requireAuth(ctx: ResolverContext): AuthContext {
  if (!ctx.auth.userId) throw new AuthError('UNAUTHENTICATED', 'Authentication required');
  return ctx.auth;
}

export function requireRole(ctx: ResolverContext, ...roles: string[]): AuthContext {
  const auth = requireAuth(ctx);
  if (!roles.some((r) => auth.roles.includes(r))) {
    throw new AuthError('FORBIDDEN', `Requires one of: ${roles.join(', ')}`);
  }
  return auth;
}

export function requireAdmin(ctx: ResolverContext): AuthContext {
  return requireRole(ctx, 'OWNER', 'STAFF');
}

export function requireOwner(ctx: ResolverContext): AuthContext {
  return requireRole(ctx, 'OWNER');
}
