import type { Metadata } from 'next';
import { DashboardIntro } from '@/components/dashboard-intro';
import { requireRole } from '@/lib/session';

export const metadata: Metadata = { title: 'Admin dashboard | Vestiq' };

export default async function AdminPage() {
  await requireRole('ADMIN');
  return (
    <DashboardIntro title="Admin dashboard" text="Stores, staff and products will appear here." />
  );
}
