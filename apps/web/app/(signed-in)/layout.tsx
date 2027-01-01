import Image from 'next/image';
import type { ReactNode } from 'react';
import { getCurrentUser } from '@/lib/session';
import { SignOutButton } from './sign-out-button';

/** The frame around every dashboard. It does not check access: each page calls `requireRole`. */
export default async function SignedInLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-2 sm:px-6">
          <Image
            src="/vestiq-logo.png"
            alt="Vestiq"
            width={96}
            height={96}
            loading="eager"
            className="h-16 w-16 object-cover"
          />
          <span data-testid="user-name" className="ml-auto truncate text-sm">
            {user?.name}
          </span>
          <SignOutButton />
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">{children}</main>
    </>
  );
}
