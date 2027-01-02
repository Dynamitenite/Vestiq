import { randomUUID } from 'node:crypto';
import { expect, type Page, test } from '@playwright/test';

const PASSWORD = 'my new password';
const UNKNOWN_TOKEN = 'A'.repeat(43); // looks like a real one, but no link has it

async function choosePassword(page: Page, confirmPassword = PASSWORD) {
  await page.getByTestId('reset-password').fill(PASSWORD);
  await page.getByTestId('reset-confirm-password').fill(confirmPassword);
  await page.getByTestId('reset-submit').click();
}

test('asking for a link shows the same message with and without an account', async ({ page }) => {
  const messages: (string | null)[] = [];
  for (const email of ['customer@vestiq.test', `nobody-${randomUUID()}@vestiq.test`]) {
    await page.goto('/login');
    await page.getByTestId('login-forgot-link').click();
    await expect(page).toHaveURL('/forgot-password');
    await page.getByTestId('forgot-email').fill(email);
    await page.getByTestId('forgot-submit').click();
    messages.push(await page.getByTestId('forgot-sent').textContent());
  }
  expect(messages[0]).toContain('If this email has an account');
  expect(messages[1]).toBe(messages[0]);
});

test('different passwords show an error and send nothing', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/auth/password/reset')) sent.push(request.url());
  });

  await page.goto(`/reset-password?token=${UNKNOWN_TOKEN}`);
  await choosePassword(page, 'something else');
  await expect(page.getByTestId('reset-confirm-password-error')).toHaveText(
    'The passwords do not match',
  );
  await expect(page.getByTestId('reset-confirm-password')).toBeFocused();
  expect(sent).toEqual([]);
});

test('a link that does not work is refused, and leads to a new one', async ({ page }) => {
  await page.goto('/reset-password');
  await expect(page.getByTestId('reset-link-error')).toHaveText('This reset link is not complete');

  await page.goto(`/reset-password?token=${UNKNOWN_TOKEN}`);
  await choosePassword(page);
  await expect(page.getByTestId('reset-link-error')).toHaveText(
    'This reset link has expired or was already used',
  );
  await page.getByTestId('reset-new-link').click();
  await expect(page).toHaveURL('/forgot-password');
});

// The answer of the API is simulated here, because the real link is only in the API terminal.
// The real reset is tested in apps/api/test/db/password-endpoints.test.ts.
test('after a reset the user is sent to the login page', async ({ page }) => {
  let body: unknown;
  await page.route('**/api/v1/auth/password/reset', async (route) => {
    body = route.request().postDataJSON();
    await route.fulfill({ status: 204 });
  });

  await page.goto('/reset-password?token=a-token');
  await choosePassword(page);
  await expect(page).toHaveURL('/login?reset=1');
  await expect(page.getByTestId('login-reset')).toHaveText('Password changed. Please sign in.');
  expect(body).toEqual({ token: 'a-token', password: PASSWORD, confirmPassword: PASSWORD });
});
