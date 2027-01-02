import Image from 'next/image';
import type { ReactNode } from 'react';

/** The look of the pages for people who are not signed in: a clothing tag with the logo. */
export function AuthPage({
  title,
  logoTestId,
  children,
}: {
  title: string;
  logoTestId: string;
  children: ReactNode;
}) {
  return (
    <main className="bg-navy flex min-h-dvh flex-col items-center px-4 pb-10">
      {/* The string the tag hangs on. It ends in the punched hole. */}
      <div aria-hidden className="bg-sky -mb-8 h-20 w-0.5 sm:h-28" />
      <div className="hang-tag w-full max-w-sm bg-white px-8 pt-12 pb-10 sm:px-10">
        <Image
          data-testid={logoTestId}
          src="/vestiq-logo.png"
          alt="Vestiq"
          width={208}
          height={208}
          loading="eager"
          className="mx-auto h-48 w-40 object-cover"
        />
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">{title}</h1>
        {children}
      </div>
    </main>
  );
}
