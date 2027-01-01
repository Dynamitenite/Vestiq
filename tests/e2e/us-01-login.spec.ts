import { expect, type Page, test } from '@playwright/test';

// Created by `pnpm db:seed`.
const PASSWORD = 'Vestiq-demo-1';

async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto('/login');
  await page.getByTestId('login-email').fill(email);
  await page.getByTestId('login-password').fill(password);
  await page.getByTestId('login-submit').click();
}

for (const { email, path, title } of [
  { email: 'admin@vestiq.test', path: '/admin', title: 'Admin dashboard' },
  { email: 'manager@vestiq.test', path: '/store', title: 'Store dashboard' },
  { email: 'staff@vestiq.test', path: '/fulfilment', title: 'Fulfilment dashboard' },
  { email: 'customer@vestiq.test', path: '/account', title: 'My account' },
]) {
  test(`${email} signs in and sees "${title}"`, async ({ page }) => {
    await signIn(page, email);
    await expect(page).toHaveURL(path);
    await expect(page.getByTestId('dashboard-title')).toHaveText(title);
  });
}

test('a wrong password shows an error and the user stays signed out', async ({ page }) => {
  await signIn(page, 'customer@vestiq.test', 'wrong password');
  await expect(page.getByTestId('login-error')).toHaveText('Email or password is incorrect');

  await page.goto('/account');
  await expect(page).toHaveURL('/login');
});

test('empty fields ask for the missing information', async ({ page }) => {
  await page.goto('/login');
  await page.getByTestId('login-submit').click();
  await expect(page.getByTestId('login-email-error')).toHaveText('Enter your email');
  await expect(page.getByTestId('login-password-error')).toHaveText('Enter your password');
  await expect(page.getByTestId('login-email')).toBeFocused();
});

test('a customer cannot open the admin dashboard', async ({ page }) => {
  await signIn(page, 'customer@vestiq.test');
  await expect(page).toHaveURL('/account');

  await page.goto('/admin');
  await expect(page).toHaveURL('/account');
  await expect(page.getByTestId('dashboard-title')).toHaveText('My account');
});

test('signing out closes the private pages', async ({ page }) => {
  await signIn(page, 'customer@vestiq.test');
  await page.getByTestId('sign-out').click();
  await expect(page).toHaveURL('/login');

  await page.goto('/account');
  await expect(page).toHaveURL('/login');
});

test('the login page shows the Vestiq logo', async ({ page }) => {
  await page.goto('/login');
  // A broken image is still "visible", so check that the file really loaded
  await expect(page.getByTestId('login-logo')).not.toHaveJSProperty('naturalWidth', 0);
});
