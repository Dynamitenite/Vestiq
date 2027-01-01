import type { Metadata } from 'next';
import Link from 'next/link';
import { DashboardIntro } from '@/components/dashboard-intro';
import { Button } from '@/components/ui/button';
import { requireRole } from '@/lib/session';

export const metadata: Metadata = { title: 'My account | Vestiq' };

export default async function AccountPage() {
  await requireRole('CUSTOMER');
  return (
    <>
      <DashboardIntro title="My account" text="Your orders and returns will appear here." />
      <Button asChild variant="outline" className="mt-6">
        <Link href="/account/profile" data-testid="account-profile-link">
          My profile
        </Link>
      </Button>
    </>
  );
}
