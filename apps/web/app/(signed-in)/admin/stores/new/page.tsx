import type { Metadata } from 'next';
import Link from 'next/link';
import { requireRole } from '@/lib/session';
import { StoreForm } from './store-form';

export const metadata: Metadata = { title: 'Add store | Vestiq' };

export default async function NewStorePage() {
  await requireRole('ADMIN');
  return (
    <div className="max-w-md">
      <Link
        href="/admin/stores"
        data-testid="store-back"
        className="text-muted-foreground text-sm underline-offset-4 hover:underline"
      >
        Back to stores
      </Link>
      <h1 data-testid="store-title" className="mt-4 mb-8 text-3xl font-semibold tracking-tight">
        Add store
      </h1>
      <StoreForm />
    </div>
  );
}
