import { homePageFor, loadWebEnv, type Me, type UserRole } from '@vestiq/shared';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

/** Asks the API from the server, as the user who opened the page. Never cached: others must not see it. */
async function requestApi(path: string): Promise<Response> {
  return fetch(`${loadWebEnv().API_URL}/api/v1${path}`, {
    headers: { cookie: (await cookies()).toString() },
    cache: 'no-store',
  });
}

/** Loads data for a page. Call `requireRole` first. Only for server components. */
export async function getApi<T>(path: string): Promise<T> {
  const response = await requestApi(path);
  if (!response.ok) throw new Error(`GET ${path} answered ${response.status}`);
  return (await response.json()) as T;
}

/** Who is signed in, or undefined. Asks the API once per page load, however often it is called. */
export const getCurrentUser = cache(async (): Promise<Me | undefined> => {
  if ((await cookies()).size === 0) return undefined;
  const response = await requestApi('/me');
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
