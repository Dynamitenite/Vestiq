import type { Metadata } from 'next';
import { DashboardIntro } from '@/components/dashboard-intro';
import { requireRole } from '@/lib/session';

export const metadata: Metadata = { title: 'My account | Vestiq' };

export default async function AccountPage() {
  await requireRole('CUSTOMER');
  return <DashboardIntro title="My account" text="Your orders and returns will appear here." />;
}
