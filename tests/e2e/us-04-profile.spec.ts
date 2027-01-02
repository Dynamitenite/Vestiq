import { expect, type Page, test } from '@playwright/test';
import { signIn } from './sign-in';

async function expectProfile(page: Page, name: string, phone: string) {
  await expect(page.getByTestId('profile-name')).toHaveValue(name);
  await expect(page.getByTestId('profile-phone')).toHaveValue(phone);
}

test.describe('a customer', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, 'customer@vestiq.test');
    await expect(page).toHaveURL('/account');
    // The same start for every test, whatever an earlier run has saved.
    const reset = await page.request.patch('/api/v1/me', {
      data: { name: 'Demo Customer', phone: '90000 00001' },
    });
    expect(reset.ok()).toBe(true);
  });

  test('saves a new name and phone, and both are still there after a reload', async ({ page }) => {
    await page.getByTestId('account-profile-link').click();
    await expect(page).toHaveURL('/account/profile');
    await expectProfile(page, 'Demo Customer', '+919000000001');

    await page.getByTestId('profile-name').fill('Asha Kumar');
    await page.getByTestId('profile-phone').fill('98765 43210');
    await page.getByTestId('profile-submit').click();
    await expect(page.getByTestId('profile-saved')).toHaveText('Your changes are saved');
    await expect(page.getByTestId('user-name')).toHaveText('Asha Kumar');

    await page.reload();
    await expectProfile(page, 'Asha Kumar', '+919876543210');
  });

  test('removes the phone by clearing the field', async ({ page }) => {
    await page.goto('/account/profile');
    await page.getByTestId('profile-phone').fill('');
    await page.getByTestId('profile-submit').click();
    await expect(page.getByTestId('profile-saved')).toHaveText('Your changes are saved');

    await page.reload();
    await expectProfile(page, 'Demo Customer', '');
  });

  test('an invalid phone shows an error and changes nothing', async ({ page }) => {
    await page.goto('/account/profile');
    await page.getByTestId('profile-name').fill('Somebody Else');
    await page.getByTestId('profile-phone').fill('12345');
    await page.getByTestId('profile-submit').click();
    await expect(page.getByTestId('profile-phone-error')).toHaveText(
      'Enter a 10-digit Indian mobile number, for example 98765 43210',
    );
    await expect(page.getByTestId('profile-phone')).toBeFocused();

    await page.reload();
    await expectProfile(page, 'Demo Customer', '+919000000001');
  });
});

test('staff cannot open the customer profile page', async ({ page }) => {
  await signIn(page, 'staff@vestiq.test');
  await expect(page).toHaveURL('/fulfilment');

  await page.goto('/account/profile');
  await expect(page).toHaveURL('/fulfilment');
});
