import { expect, type Page, test } from '@playwright/test';
import { signIn } from './sign-in';

/** Fills the required fields with values that are right, except for the given changes. */
async function fillStore(page: Page, changes: Record<string, string> = {}) {
  const values = {
    code: 'RSP',
    name: 'Saravanampatti',
    address: '18 Sathy Road, Saravanampatti',
    pincode: '641035',
    ...changes,
  };
  for (const [field, value] of Object.entries(values)) {
    await page.getByTestId(`store-${field}`).fill(value);
  }
}

test.describe('an admin', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, 'admin@vestiq.test');
    await expect(page).toHaveURL('/admin');
  });

  test('adds a store without a phone, and the directory shows it', async ({ page }) => {
    const code = `E${Date.now().toString(36)}`; // new for each run: a store cannot be deleted
    await page.getByTestId('admin-stores-link').click();
    await expect(page.getByTestId('store-row-CWH')).toContainText('Warehouse');

    await page.getByTestId('stores-add').click();
    await fillStore(page, { code });
    await page.getByTestId('store-can-pickup').uncheck();
    await page.getByTestId('store-submit').click();

    await expect(page).toHaveURL('/admin/stores');
    const row = page.getByTestId(`store-row-${code.toUpperCase()}`);
    await expect(row).toContainText('Saravanampatti');
    await expect(row).toContainText('18 Sathy Road, Saravanampatti, 641035');
    await expect(row).toContainText('Ships orders');
    await expect(row).not.toContainText('pickup');
  });

  test('a code that exists is refused beside the field, also in small letters', async ({
    page,
  }) => {
    await page.goto('/admin/stores/new');
    await fillStore(page, { code: 'rsp' });
    await page.getByTestId('store-submit').click();
    await expect(page.getByTestId('store-code-error')).toHaveText(
      'A store with this code already exists',
    );
    await expect(page.getByTestId('store-code')).toBeFocused();
    await expect(page).toHaveURL('/admin/stores/new');
  });

  test('a blank address is refused, and nothing is sent', async ({ page }) => {
    let sent = 0;
    await page.route('**/api/v1/stores', (route) => {
      sent += 1;
      return route.continue();
    });
    await page.goto('/admin/stores/new');
    await fillStore(page, { address: '   ' });
    await page.getByTestId('store-submit').click();
    await expect(page.getByTestId('store-address-error')).toHaveText('Enter an address');
    expect(sent).toBe(0);
  });

  test('an unknown pincode is refused beside the field', async ({ page }) => {
    await page.goto('/admin/stores/new');
    await fillStore(page, { pincode: '999999' });
    await page.getByTestId('store-submit').click();
    await expect(page.getByTestId('store-pincode-error')).toHaveText(
      'This pincode is not in our list. Check the number',
    );
  });
});

test('staff cannot open the store pages', async ({ page }) => {
  await signIn(page, 'staff@vestiq.test');
  await expect(page).toHaveURL('/fulfilment');
  for (const path of ['/admin/stores', '/admin/stores/new']) {
    await page.goto(path);
    await expect(page).toHaveURL('/fulfilment');
  }
});
