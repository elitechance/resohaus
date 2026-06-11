import { test, expect, request } from '@playwright/test';

const BASE_URL = process.env.RESOHAUS_DEPLOYED_URL ?? 'https://dev-resohaus.lokalbase.app';

test.describe('Deployed dev instance smoke', () => {
  test.use({ baseURL: BASE_URL });

  test('storefront index serves 200', async ({ page }) => {
    const res = await page.goto('/');
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(/.+/);
  });

  test('admin SPA loads', async ({ page }) => {
    const res = await page.goto('/admin/');
    expect(res?.status()).toBe(200);
  });

  test('graphql health is ok', async () => {
    const ctx = await request.newContext({ baseURL: BASE_URL });
    const r = await ctx.post('/graphql', { data: { query: '{ health }' } });
    expect(r.ok()).toBe(true);
    const body = await r.json();
    expect(body.data?.health).toBe('ok');
  });

  test('listProducts returns a (possibly empty) array', async () => {
    const ctx = await request.newContext({ baseURL: BASE_URL });
    const r = await ctx.post('/graphql', { data: { query: '{ listProducts { id name slug } }' } });
    expect(r.ok()).toBe(true);
    const body = await r.json();
    expect(Array.isArray(body.data?.listProducts)).toBe(true);
  });

  test('listCategories returns a (possibly empty) array', async () => {
    const ctx = await request.newContext({ baseURL: BASE_URL });
    const r = await ctx.post('/graphql', { data: { query: '{ listCategories { id name } }' } });
    expect(r.ok()).toBe(true);
    const body = await r.json();
    expect(Array.isArray(body.data?.listCategories)).toBe(true);
  });
});
