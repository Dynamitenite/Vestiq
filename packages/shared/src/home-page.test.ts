import { expect, it } from 'vitest';
import { homePageFor } from './home-page.js';

it.each([
  ['ADMIN', '/admin'],
  ['STORE_MANAGER', '/store'],
  ['STORE_STAFF', '/fulfilment'],
  ['CUSTOMER', '/account'],
] as const)('sends %s to %s', (role, page) => {
  expect(homePageFor(role)).toBe(page);
});
