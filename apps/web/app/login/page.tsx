import { homePageFor } from '@vestiq/shared';
import type { Metadata } from 'next';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/session';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Sign in to Vestiq' };

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(homePageFor(user.role));

  return (
    <main className="bg-navy flex min-h-dvh flex-col items-center px-4 pb-10">
      {/* The string the tag hangs on. It ends in the punched hole. */}
      <div aria-hidden className="bg-sky -mb-8 h-20 w-0.5 sm:h-28" />
      <div className="hang-tag w-full max-w-sm bg-white px-8 pt-12 pb-10 sm:px-10">
        <Image
          data-testid="login-logo"
          src="/vestiq-logo.png"
          alt="Vestiq"
          width={208}
          height={208}
          loading="eager"
          className="mx-auto h-48 w-40 object-cover"
        />
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">Sign in</h1>
        <LoginForm />
      </div>
    </main>
  );
}
