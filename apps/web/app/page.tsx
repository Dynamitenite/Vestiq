import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function HomePage() {
  return (
    <main className="mx-auto max-w-2xl p-8">
      <Image
        data-testid="home-logo"
        src="/vestiq-logo.png"
        alt="Vestiq logo"
        width={240}
        height={240}
        loading="eager"
      />
      {/* The logo already shows the name, so the heading is only for screen readers */}
      <h1 data-testid="home-title" className="sr-only">
        Vestiq
      </h1>
      <p className="text-muted-foreground mt-2">Multi-store inventory, orders and fulfilment.</p>
      <Button asChild className="mt-6">
        <Link data-testid="home-sign-in" href="/login">
          Sign in
        </Link>
      </Button>
    </main>
  );
}
