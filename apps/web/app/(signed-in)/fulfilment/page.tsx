import type { Metadata } from 'next';
import { DashboardIntro } from '@/components/dashboard-intro';
import { requireRole } from '@/lib/session';

export const metadata: Metadata = { title: 'Fulfilment dashboard | Vestiq' };

export default async function FulfilmentPage() {
  await requireRole('STORE_STAFF');
  return (
    <DashboardIntro
      title="Fulfilment dashboard"
      text="Orders to pick, pack and hand over will appear here."
    />
  );
}
