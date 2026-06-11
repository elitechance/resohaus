import { defineWorkersConfig } from '@cloudflare/vitest-pool-workers/config';

export default defineWorkersConfig({
  test: {
    poolOptions: {
      workers: {
        miniflare: {
          compatibilityDate: '2025-07-18',
          compatibilityFlags: ['nodejs_compat'],
          d1Databases: ['DB'],
          r2Buckets: ['R2_STORAGE', 'R2_ASSETS'],
          bindings: {
            ENVIRONMENT: 'test',
            JWT_SECRET: 'test-secret',
            INSTANCE_SUBDOMAIN: 'resohaus',
            REALTIME_URL: 'http://localhost:9999',
            STRIPE_SECRET_KEY: 'sk_test_dummy',
            STRIPE_WEBHOOK_SECRET: 'whsec_dummy',
            RESEND_API_KEY: 're_dummy',
          },
        },
      },
    },
    include: ['worker/**/*.spec.ts'],
  },
});
