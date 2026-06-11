import { env } from 'cloudflare:test';
import type { ResolverContext, WorkerEnv } from '../types';

export interface CtxOpts {
  userId?: string;
  tenantId?: string;
  roles?: string[];
}

export function buildCtx(opts: CtxOpts = {}): ResolverContext {
  const e = env as unknown as WorkerEnv;
  return {
    env: e,
    db: e.DB,
    auth: {
      userId: opts.userId ?? 'USR-TEST-001',
      tenantId: opts.tenantId ?? 'TENANT-RESOHAUS',
      roles: opts.roles ?? [],
    },
  };
}
