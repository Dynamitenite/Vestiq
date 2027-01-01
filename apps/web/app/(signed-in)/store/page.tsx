import type { Metadata } from 'next';
import { DashboardIntro } from '@/components/dashboard-intro';
import { requireRole } from '@/lib/session';

export const metadata: Metadata = { title: 'Store dashboard | Vestiq' };

export default async function StorePage() {
  await requireRole('STORE_MANAGER');
  return (
    <DashboardIntro
      title="Store dashboard"
      text="Stock, transfers and reports for your stores will appear here."
    />
  );
}
