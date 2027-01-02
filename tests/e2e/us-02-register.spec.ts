import { randomUUID } from 'node:crypto';
import { expect, type Page, test } from '@playwright/test';
import { signIn } from './sign-in';

const PASSWORD = 'my new password';

async function register(page: Page, email: string, confirmPassword = PASSWORD) {
  await page.getByTestId('register-name').fill('Asha Kumar');
  await page.getByTestId('register-email').fill(email);
  await page.getByTestId('register-password').fill(PASSWORD);
  await page.getByTestId('register-confirm-password').fill(confirmPassword);
  await page.getByTestId('register-submit').click();
}

test('a new customer registers, signs in, and cannot open the admin dashboard', async ({
  page,
}) => {
  // New for every run, because the account stays in the database.
  const email = `us-02-${randomUUID()}@vestiq.test`;
  await page.goto('/login');
  await page.getByTestId('login-register-link').click();
  await expect(page).toHaveURL('/register');

  await register(page, email);
  await expect(page).toHaveURL('/login?registered=1');
  await expect(page.getByTestId('login-registered')).toHaveText('Account created. Please sign in.');

  await signIn(page, email, PASSWORD);
  await expect(page).toHaveURL('/account');
  await expect(page.getByTestId('user-name')).toHaveText('Asha Kumar');

  await page.goto('/admin');
  await expect(page).toHaveURL('/account');
  await expect(page.getByTestId('dashboard-title')).toHaveText('My account');
});

test('an invalid email and different passwords show two errors and send nothing', async ({
  page,
}) => {
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/auth/register')) sent.push(request.url());
  });

  await page.goto('/register');
  await register(page, 'asha', 'something else');
  await expect(page.getByTestId('register-email-error')).toHaveText('Enter a valid email address');
  await expect(page.getByTestId('register-confirm-password-error')).toHaveText(
    'The passwords do not match',
  );
  await expect(page.getByTestId('register-email')).toBeFocused();
  expect(sent).toEqual([]);
});

test('an email that has an account is refused, and that account still works', async ({ page }) => {
  await page.goto('/register');
  await register(page, 'customer@vestiq.test');
  await expect(page.getByTestId('register-email-error')).toHaveText(
    'An account with this email already exists',
  );
  await expect(page.getByTestId('register-email')).toBeFocused();
  await expect(page).toHaveURL('/register');

  await signIn(page, 'customer@vestiq.test'); // with its own password, not the new one
  await expect(page).toHaveURL('/account');
});
