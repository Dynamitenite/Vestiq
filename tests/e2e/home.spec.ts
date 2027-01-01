import { expect, test } from '@playwright/test';

test('home page shows the Vestiq name and logo', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle('Vestiq');
  await expect(page.getByTestId('home-title')).toHaveText('Vestiq');
  // A broken image is still "visible", so check that the file really loaded
  await expect(page.getByTestId('home-logo')).toHaveJSProperty('complete', true);
  await expect(page.getByTestId('home-logo')).not.toHaveJSProperty('naturalWidth', 0);
});
