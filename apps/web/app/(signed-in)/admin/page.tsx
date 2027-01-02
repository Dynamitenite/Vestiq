import type { Metadata } from 'next';
import Link from 'next/link';
import { DashboardIntro } from '@/components/dashboard-intro';
import { Button } from '@/components/ui/button';
import { requireRole } from '@/lib/session';

export const metadata: Metadata = { title: 'Admin dashboard | Vestiq' };

export default async function AdminPage() {
  await requireRole('ADMIN');
  return (
    <>
      <DashboardIntro title="Admin dashboard" text="Staff and products will appear here." />
      <Button asChild variant="outline" className="mt-6">
        <Link href="/admin/stores" data-testid="admin-stores-link">
          Stores
        </Link>
      </Button>
    </>
  );
}
