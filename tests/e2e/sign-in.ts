import type { Page } from '@playwright/test';

/** The password of every user that `pnpm db:seed` creates. */
const PASSWORD = 'Vestiq-demo-1';

/** Signs in through the login page. Wait for the next page before doing anything else. */
export async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto('/login');
  await page.getByTestId('login-email').fill(email);
  await page.getByTestId('login-password').fill(password);
  await page.getByTestId('login-submit').click();
}
