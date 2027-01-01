import type { Metadata } from 'next';
import Link from 'next/link';
import { requireRole } from '@/lib/session';
import { ProfileForm } from './profile-form';

export const metadata: Metadata = { title: 'My profile | Vestiq' };

export default async function ProfilePage() {
  const { name, phone, email } = await requireRole('CUSTOMER');
  return (
    <div className="max-w-md">
      <Link
        href="/account"
        data-testid="profile-back"
        className="text-muted-foreground text-sm underline-offset-4 hover:underline"
      >
        Back to my account
      </Link>
      <h1 data-testid="profile-title" className="mt-4 text-3xl font-semibold tracking-tight">
        My profile
      </h1>
      <p className="text-muted-foreground mt-3 mb-8">
        You sign in as{' '}
        <span data-testid="profile-email" className="text-foreground font-medium break-words">
          {email}
        </span>
        .
      </p>
      <ProfileForm name={name} phone={phone} />
    </div>
  );
}
