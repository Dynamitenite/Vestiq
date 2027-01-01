import type { UserRole } from './enums.js';

const HOME_PAGES: Record<UserRole, string> = {
  ADMIN: '/admin',
  STORE_MANAGER: '/store',
  STORE_STAFF: '/fulfilment',
  CUSTOMER: '/account',
};

/** The page a user sees right after signing in. */
export function homePageFor(role: UserRole): string {
  return HOME_PAGES[role];
}
