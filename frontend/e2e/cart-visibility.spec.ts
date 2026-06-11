import { test, expect } from '@playwright/test';

test.describe('Cart visibility from the storefront shell', () => {
  test('badge increments after add-to-cart and links to /cart', async ({ page }) => {
    // Seed a clean session-token so this test starts with an empty cart.
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.setItem('resohaus_cart_session', `sess-e2e-${Date.now()}-${Math.random()}`);
    });
    await page.reload();

    // The home URL '/' now renders the category-grid landing. Navigate into
    // /products to reach the catalog with `resohaus-product-card` rows.
    await expect(page).toHaveURL(/\//);
    const cartButton = page.locator('.cart-link').first();
    await expect(cartButton).toBeVisible();
    // Empty cart → no badge.
    await expect(cartButton.locator('ion-badge')).toHaveCount(0);

    await page.goto('/products');
    // Open first product card.
    await page.locator('resohaus-product-card').first().click();
    await expect(page).toHaveURL(/\/products\/[^/]+/);

    // Add to cart on the PDP.
    await page.locator('ion-button:has-text("Add to cart")').click();

    // After add-to-cart the existing PDP flow navigates to /cart.
    await expect(page).toHaveURL(/\/cart/);

    // Header badge now shows '1'.
    await expect(cartButton.locator('ion-badge')).toHaveText('1');

    // Cart line is visible.
    await expect(page.locator('ion-item').first()).toBeVisible();

    // Click the badge from /cart back to /cart — should be idempotent.
    await cartButton.click();
    await expect(page).toHaveURL(/\/cart/);
  });
});
