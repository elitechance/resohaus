import { test, expect, request } from '@playwright/test';

const GRAPHQL_URL = 'http://127.0.0.1:7720/graphql';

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

async function setIsCustomizable(token: string, productId: string, value: boolean) {
  const ctx = await request.newContext();
  await ctx.post(GRAPHQL_URL, {
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    data: {
      query: `mutation U($id: ID!, $i: AdminUpdateProductInput!) { adminUpdateProduct(id: $id, input: $i) { id isCustomizable } }`,
      variables: { id: productId, i: { isCustomizable: value } },
    },
  });
}

test.describe('Customizable product flow', () => {
  let token: string;

  test.beforeAll(async () => {
    token = await ownerToken();
    await setIsCustomizable(token, 'PROD-RH-TEE', true);
  });

  test.afterAll(async () => {
    await setIsCustomizable(token, 'PROD-RH-TEE', false);
  });

  test('PDP requires customization text and add-to-cart succeeds with it', async ({ page }) => {
    // Fresh cart session.
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.setItem('resohaus_cart_session', `sess-cust-${Date.now()}-${Math.random()}`);
    });
    await page.goto('/products/classic-tee');

    // Customization card is rendered.
    await expect(page.locator('.customization')).toBeVisible();
    const addBtn = page.locator('ion-button:has-text("Add to cart")');
    // Empty text → button has aria-disabled.
    await expect(addBtn).toHaveAttribute('aria-disabled', 'true');

    // Fill the text → button enables.
    // Target the inner textarea and dispatch both 'input' (native) + 'ionInput'
    // (Ionic) so the [(ngModel)] picks up the change reliably across Ionic versions.
    const inner = page.locator('ion-textarea textarea').first();
    await inner.fill('Engrave: Maya');
    await page.evaluate(() => {
      const ta = document.querySelector('ion-textarea textarea') as HTMLTextAreaElement | null;
      if (ta) {
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        ta.dispatchEvent(new CustomEvent('ionInput', { detail: { value: ta.value }, bubbles: true }));
      }
    });
    // Ionic removes aria-disabled / disabled attrs when re-enabled, rather than flipping them to "false".
    await expect(addBtn).not.toHaveAttribute('disabled');
    await addBtn.click();

    // Lands on cart with the line + customization text rendered.
    await expect(page).toHaveURL(/\/cart/);
    await expect(page.locator('.customization').first()).toContainText('Engrave: Maya');
  });
});
