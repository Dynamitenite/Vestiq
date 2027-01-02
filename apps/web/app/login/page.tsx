import { homePageFor } from '@vestiq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthPage } from '@/components/auth-page';
import { getCurrentUser } from '@/lib/session';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Sign in to Vestiq' };

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const user = await getCurrentUser();
  if (user) redirect(homePageFor(user.role));
  const { registered, reset } = await searchParams;

  return (
    <AuthPage title="Sign in" logoTestId="login-logo">
      {registered && <Notice testId="login-registered">Account created. Please sign in.</Notice>}
      {reset && <Notice testId="login-reset">Password changed. Please sign in.</Notice>}
      <LoginForm />
      <p className="mt-6 text-sm">
        <Link
          href="/forgot-password"
          data-testid="login-forgot-link"
          className="font-medium underline underline-offset-4"
        >
          Forgot password?
        </Link>
      </p>
      <p className="text-muted-foreground mt-3 text-sm">
        New to Vestiq?{' '}
        <Link
          href="/register"
          data-testid="login-register-link"
          className="text-foreground font-medium underline underline-offset-4"
        >
          Create an account
        </Link>
      </p>
    </AuthPage>
  );
}

function Notice({ testId, children }: { testId: string; children: string }) {
  return (
    <p
      role="status"
      data-testid={testId}
      className="bg-secondary mb-6 rounded-md px-4 py-3 text-sm font-medium"
    >
      {children}
    </p>
  );
}
