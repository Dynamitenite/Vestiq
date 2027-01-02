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
      <div className="mt-6 flex flex-wrap gap-3">
        <Button asChild>
          <Link data-testid="home-sign-in" href="/login">
            Sign in
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link data-testid="home-register" href="/register">
            Create an account
          </Link>
        </Button>
      </div>
    </main>
  );
}
