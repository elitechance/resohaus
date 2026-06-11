# Resohaus

Internal single-vendor ecommerce app, deployed via the Lokal marketplace pipeline as `visibility=internal`.

Plan: [`personal/docs/resohaus/plans/initial/`](../../docs/resohaus/plans/initial/)
Conventions: [`personal/docs/resohaus/conventions/`](../../docs/resohaus/conventions/)

## Layout

```
frontend/   Ionic / Angular SPA — storefront + admin under one router
worker/     Cloudflare Worker — GraphQL API, Stripe webhook, Resend, D1
ui/         Shared Angular component library (@resohaus/ui)
shared/     Cross-surface types + Zod schemas (@resohaus/shared)
```

## Local development

```bash
# Worker (port 7720)
npm run start:worker

# Frontend (port 7020)
npm run start:frontend

# Apply migrations + seeds against local D1
npm run migrate:worker
npm run seed:worker

# Run tests
npm test
npm run e2e
```

See [`personal/docs/resohaus/conventions/backend-resolvers.md`](../../docs/resohaus/conventions/backend-resolvers.md) for local-dev conventions.

## Stack

- Angular 19 + Ionic 8 (Nx 20 monorepo)
- Cloudflare Workers + D1 + R2 (via lokal CLI)
- Stripe Checkout (hosted) for payments
- Resend for transactional email
- Vitest + Karma + Playwright for tests
