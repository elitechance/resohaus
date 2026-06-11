import { test, expect } from '@playwright/test';

test.describe('phase 0 smoke', () => {
  test('home renders the category-grid landing under the shell', async ({ page }) => {
    await page.goto('/');
    // Shell wordmark is always visible.
    await expect(page.locator('.logo')).toContainText('RESOHAUS');
    // New landing surfaces "Shop by category" + at least one category card.
    await expect(page.getByText(/Shop by category/i)).toBeVisible();
    await expect(page.locator('.cat-card').first()).toBeVisible();
  });

  test('login page renders', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByText(/Sign in to Resohaus/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Sign in/i })).toBeVisible();
  });

  test('/admin (dashboard) renders a Sign-in CTA when logged out — stays on /admin URL', async ({ page }) => {
    // Clear any stored auth token
    await page.goto('/');
    await page.evaluate(() => {
      sessionStorage.clear();
      localStorage.clear();
    });
    await page.goto('/admin');
    // URL stays on /admin (no redirect to /login).
    await expect(page).toHaveURL(/\/admin\/?$/);
    // Inline Sign-in CTA visible.
    await expect(page.getByText(/Sign in to manage the shop/i)).toBeVisible();
  });

  test('admin sub-page (e.g. /admin/products) still redirects to /login when logged out', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      sessionStorage.clear();
      localStorage.clear();
    });
    await page.goto('/admin/products');
    await expect(page).toHaveURL(/\/login(\?|$)/);
  });
});
