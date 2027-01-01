import { homePageFor, loadWebEnv, type Me, type UserRole } from '@vestiq/shared';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

/** Who is signed in, or undefined. Asks the API once per page load, however often it is called. */
export const getCurrentUser = cache(async (): Promise<Me | undefined> => {
  const cookie = (await cookies()).toString();
  if (!cookie) return undefined;
  const response = await fetch(`${loadWebEnv().API_URL}/api/v1/me`, {
    headers: { cookie },
    cache: 'no-store',
  });
  if (response.status === 401) return undefined;
  if (!response.ok) throw new Error(`GET /me answered ${response.status}`);
  return (await response.json()) as Me;
});

/**
 * Call this first in every page that is not public. Others are sent to where they belong.
 * It only decides what people see: the API checks every request again.
 */
export async function requireRole(role: UserRole): Promise<Me> {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  if (user.role !== role) redirect(homePageFor(user.role));
  return user;
}
