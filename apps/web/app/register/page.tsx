import { homePageFor } from '@vestiq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthPage } from '@/components/auth-page';
import { getCurrentUser } from '@/lib/session';
import { RegisterForm } from './register-form';

export const metadata: Metadata = { title: 'Create your Vestiq account' };

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) redirect(homePageFor(user.role));

  return (
    <AuthPage title="Create your account" logoTestId="register-logo">
      <RegisterForm />
      <p className="text-muted-foreground mt-6 text-sm">
        Already have an account?{' '}
        <Link
          href="/login"
          data-testid="register-login-link"
          className="text-foreground font-medium underline underline-offset-4"
        >
          Sign in
        </Link>
      </p>
    </AuthPage>
  );
}
