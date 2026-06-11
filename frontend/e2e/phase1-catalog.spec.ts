import { test, expect, request } from '@playwright/test';
import { login, logout } from './helpers/login';

const SLUG = `e2e-tee-${Date.now().toString(36)}`;
const NAME = `E2E Tee ${Date.now()}`;
const GRAPHQL_URL = 'http://127.0.0.1:7720/graphql';

async function gqlAuthed(token: string, query: string, variables?: Record<string, unknown>) {
  const ctx = await request.newContext();
  const res = await ctx.post(GRAPHQL_URL, {
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    data: { query, variables },
  });
  return (await res.json()) as { data?: unknown; errors?: { message: string }[] };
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
  const body = (await res.json()) as { data: { login: { accessToken: string } } };
  return body.data.login.accessToken;
}

test.describe('phase 1 — create + browse', () => {
  let createdProductId: string;

  test.beforeAll(async () => {
    // Use the GraphQL API directly to create a product + variants. The admin UI
    // is separately exercised in this same spec via owner login + edit page.
    const token = await ownerToken();
    const created = (await gqlAuthed(
      token,
      `mutation C($i: AdminCreateProductInput!) {
        adminCreateProduct(input: $i) { id }
      }`,
      {
        i: {
          slug: SLUG,
          name: NAME,
          basePriceCents: 50000,
          status: 'active',
          tagline: 'Created by e2e',
          description: 'Soft cotton tee.',
        },
      },
    )) as { data: { adminCreateProduct: { id: string } } };
    createdProductId = created.data.adminCreateProduct.id;

    await gqlAuthed(
      token,
      `mutation V($i: AdminUpsertVariantInput!) { adminUpsertVariant(input: $i) { id } }`,
      { i: { productId: createdProductId, sku: `${SLUG}-S`, optionLabel: 'Small', priceCents: 50000 } },
    );
    await gqlAuthed(
      token,
      `mutation V($i: AdminUpsertVariantInput!) { adminUpsertVariant(input: $i) { id } }`,
      { i: { productId: createdProductId, sku: `${SLUG}-L`, optionLabel: 'Large', priceCents: 52000 } },
    );
  });

  test.afterAll(async () => {
    if (createdProductId) {
      const token = await ownerToken();
      await gqlAuthed(
        token,
        `mutation A($id: ID!) { adminArchiveProduct(id: $id) { id } }`,
        { id: createdProductId },
      );
    }
  });

  test('storefront lists the new product and PDP shows variants', async ({ page }) => {
    await logout(page);
    await page.goto('/products');
    await expect(page.getByText(NAME)).toBeVisible({ timeout: 10000 });

    // Click into the PDP via card
    await page.getByText(NAME).first().click();
    await expect(page).toHaveURL(new RegExp(`/products/${SLUG}$`));

    // PDP shows the name, both variant chips, and a price for the default variant.
    // Variants come back from the resolver ORDER BY option_label, so "Large" is the
    // default selection — but we assert order-agnostically so the test isn't
    // coupled to that ordering choice.
    await expect(page.locator('h1')).toContainText(NAME, { timeout: 10000 });
    await expect(page.getByText('Small')).toBeVisible();
    await expect(page.getByText('Large')).toBeVisible();
    const price = page.locator('resohaus-price .price');
    await expect(price).toBeVisible();
    const initialPrice = (await price.textContent())?.trim();
    expect(initialPrice === '$500.00' || initialPrice === '$520.00').toBeTruthy();

    // Switch variant — the price must change to the other one.
    const otherChip = initialPrice === '$520.00' ? 'Small' : 'Large';
    const otherPrice = initialPrice === '$520.00' ? '$500.00' : '$520.00';
    await page.getByText(otherChip).click();
    await expect(price).toHaveText(otherPrice);
  });

  test('search returns the product', async ({ page }) => {
    await logout(page);
    await page.goto('/products');
    const searchbar = page.locator('ion-searchbar input');
    // Search the exact product name so pagination doesn't bury it in results.
    await searchbar.fill(NAME);
    // 300ms debounce — give it a beat
    await page.waitForTimeout(500);
    await expect(page.getByText(NAME)).toBeVisible();
  });

  test('archive hides the product from the storefront list', async ({ page }) => {
    const token = await ownerToken();
    await gqlAuthed(
      token,
      `mutation A($id: ID!) { adminArchiveProduct(id: $id) { id status } }`,
      { id: createdProductId },
    );

    await logout(page);
    await page.goto('/products');
    await expect(page.getByText(NAME)).toHaveCount(0, { timeout: 10000 });
  });

  test('owner /admin loads after login', async ({ page }) => {
    await login(page, 'owner@resohaus.dev', 'lokal-dev');
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: /Admin dashboard/i })).toBeVisible();
  });
});
