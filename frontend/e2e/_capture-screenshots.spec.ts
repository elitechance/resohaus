// Snapshot harness — runs only when SCREENSHOTS=1 is set.
// Drops PNGs at viewport sizes for the master plan's review artifacts.
//
// Run: SCREENSHOTS=1 npx playwright test _capture-screenshots.spec.ts --project=chromium
// Output: ../docs/.../adjustments-01/phases/02-theme-restyle/tasks/05-.../artifacts/{viewport}/{page}.png

import { test } from '@playwright/test';
import path from 'node:path';

const ENABLED = process.env['SCREENSHOTS'] === '1';

const ARTIFACTS = path.resolve(
  __dirname,
  '../../../../docs/resohaus/plans/adjustments-01/phases/02-theme-restyle/tasks/05-frontend-unit-tests-and-screenshots/artifacts',
);

const VIEWPORTS = [
  { tag: '1280x800', width: 1280, height: 800 },
  { tag: '375x812', width: 375, height: 812 },
];

const PAGES: { slug: string; path: string; setup?: (page: import('@playwright/test').Page) => Promise<void> }[] = [
  { slug: 'catalog', path: '/' },
  { slug: 'pdp', path: '/products/classic-tee' },
  {
    slug: 'cart',
    path: '/cart',
    setup: async (page) => {
      await page.goto('/');
      await page.evaluate(() => {
        localStorage.setItem('resohaus_cart_session', `sess-screenshot-${Date.now()}`);
      });
      await page.goto('/products/classic-tee');
      await page.locator('ion-button:has-text("Add to cart")').click();
      // Wait for the redirect-after-add to settle.
      await page.waitForURL(/\/cart/);
    },
  },
];

test.describe('screenshot harness', () => {
  test.skip(!ENABLED, 'set SCREENSHOTS=1 to enable');

  for (const vp of VIEWPORTS) {
    test.describe(`viewport ${vp.tag}`, () => {
      test.use({ viewport: { width: vp.width, height: vp.height } });

      for (const p of PAGES) {
        test(`page ${p.slug}`, async ({ page }) => {
          if (p.setup) await p.setup(page);
          await page.goto(p.path);
          // Let lazy images flush.
          await page.waitForLoadState('networkidle');
          await page.screenshot({ path: path.join(ARTIFACTS, vp.tag, `${p.slug}.png`), fullPage: true });
        });
      }
    });
  }
});
