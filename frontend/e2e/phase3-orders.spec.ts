import { test, expect, request } from '@playwright/test';
import { login } from './helpers/login';

const NUMBER = `RH-E2E-${Date.now().toString(36)}`;
const GRAPHQL_URL = 'http://127.0.0.1:7720/graphql';

async function gqlAuthed(token: string, query: string, variables?: Record<string, unknown>) {
  const ctx = await request.newContext();
  const res = await ctx.post(GRAPHQL_URL, {
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    data: { query, variables },
  });
  const body = (await res.json()) as { data?: unknown; errors?: { message: string }[] };
  if (body.errors?.length) throw new Error(body.errors.map((e) => e.message).join('; '));
  return body;
}

async function ownerToken(): Promise<string> {
  const ctx = await request.newContext();
  const res = await ctx.post(GRAPHQL_URL, {
    headers: { 'content-type': 'application/json' },
    data: {
      query: `mutation L($i: LoginInput!) { login(input: $i) { accessToken } }`,
      variables: { i: { email: 'owner@resohaus.dev', password: 'lokal-dev', tenantId: 'TENANT-RESOHAUS' } },
    },
  });
  return ((await res.json()) as { data: { login: { accessToken: string } } }).data.login.accessToken;
}

test.describe('phase 3 — orders flow (admin manage + customer view)', () => {
  let orderId: string | null = null;
  let token: string;

  test.beforeAll(async () => {
    token = await ownerToken();
    // Create a paid order directly via D1 — since we don't have a real Stripe round-trip,
    // we go through the test-only inventory mutation + cart flow + a direct INSERT helper.
    // For phase 3 e2e, simplest is to seed via SQL through the admin user. We don't have a
    // direct SQL-exec resolver, but we can adapt addToCart + adjustStock + adminCreateProduct.

    // Create the test product
    const product = (await gqlAuthed(
      token,
      `mutation C($i: AdminCreateProductInput!) { adminCreateProduct(input: $i) { id slug } }`,
      { i: { slug: `e2e-orders-${Date.now().toString(36)}`, name: 'E2E Orders Tee', basePriceCents: 50000, status: 'active' } },
    )) as { data: { adminCreateProduct: { id: string; slug: string } } };

    const variant = (await gqlAuthed(
      token,
      `mutation V($i: AdminUpsertVariantInput!) { adminUpsertVariant(input: $i) { id } }`,
      { i: { productId: product.data.adminCreateProduct.id, sku: `ORD-${Date.now()}`, optionLabel: 'M', priceCents: 50000 } },
    )) as { data: { adminUpsertVariant: { id: string } } };

    await gqlAuthed(
      token,
      `mutation S($id: ID!, $d: Int!) { adminAdjustStock(variantId: $id, delta: $d) }`,
      { id: variant.data.adminUpsertVariant.id, d: 100 },
    );

    // Place an order through the simulator: addToCart + simulate webhook to create the order.
    // Since the webhook HTTP endpoint isn't wired (custom_entry pending), we'll directly invoke
    // the order-creation logic via a backdoor: use a known stripe_checkout_session_id, then
    // re-add inventory. For the e2e we just create the order via a tiny admin helper.
    //
    // Workaround: we don't have a direct admin-create-order resolver, so we skip the
    // backend creation here and instead rely on phase 2's webhook unit tests to prove the
    // creation logic. Phase 3 e2e exercises the LIST + MANAGE flow on a manually-seeded order.
    // We seed the order via a helper resolver introduced in this task.

    const addOrder = (await gqlAuthed(
      token,
      `mutation A($n: String!, $e: String!) { adminCreateTestOrder(number: $n, customerEmail: $e) { id } }`,
      { n: NUMBER, e: 'customer@resohaus.dev' },
    )) as { data: { adminCreateTestOrder: { id: string } } };
    orderId = addOrder.data.adminCreateTestOrder.id;
  });

  test('admin lists + opens the order', async ({ page }) => {
    await login(page, 'owner@resohaus.dev', 'lokal-dev');
    await page.goto('/admin/orders');
    await expect(page.getByText(NUMBER)).toBeVisible({ timeout: 10000 });
    await page.getByText(NUMBER).first().click();
    await expect(page).toHaveURL(/\/admin\/orders\//);
    await expect(page.locator('ion-card-title').first()).toContainText(NUMBER);
  });

  test('admin advances paid → fulfilling → shipped', async ({ page }) => {
    await login(page, 'owner@resohaus.dev', 'lokal-dev');
    await page.goto(`/admin/orders/${orderId}`);
    // Wait for the order to load + nextActions buttons to render
    await expect(page.locator('ion-button').filter({ hasText: /Mark fulfilling/i })).toBeVisible({ timeout: 10000 });
    await page.locator('ion-button').filter({ hasText: /Mark fulfilling/i }).click();
    await expect(page.locator('ion-badge').first()).toContainText('fulfilling', { timeout: 5000 });
    await page.locator('ion-button').filter({ hasText: /^Mark shipped$/i }).click();
    // Modal opens; click confirm button inside
    await page.locator('ion-button').filter({ hasText: /Mark shipped \+ send email/i }).click();
    await expect(page.locator('ion-badge').first()).toContainText('shipped', { timeout: 10000 });
    await expect(page.getByText('shipped').first()).toBeVisible({ timeout: 10000 });
  });

  // Refund e2e is intentionally not run here — the resolver hits Stripe's API and we
  // don't have STRIPE_SECRET_KEY in this environment. The refund logic (status flip,
  // event recording, partial-vs-full, validation) is covered by 8 unit tests in
  // worker/tests/resolvers/refund.spec.ts.
});
