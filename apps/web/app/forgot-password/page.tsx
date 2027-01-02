import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthPage } from '@/components/auth-page';
import { ForgotPasswordForm } from './forgot-password-form';

export const metadata: Metadata = { title: 'Reset your Vestiq password' };

export default function ForgotPasswordPage() {
  return (
    <AuthPage title="Forgot your password?" logoTestId="forgot-logo">
      <ForgotPasswordForm />
      <p className="text-muted-foreground mt-6 text-sm">
        <Link
          href="/login"
          data-testid="forgot-login-link"
          className="text-foreground font-medium underline underline-offset-4"
        >
          Back to sign in
        </Link>
      </p>
    </AuthPage>
  );
}
