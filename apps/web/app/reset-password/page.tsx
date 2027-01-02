import type { Metadata } from 'next';
import { AuthPage } from '@/components/auth-page';
import { LinkProblem } from './link-problem';
import { ResetPasswordForm } from './reset-password-form';

export const metadata: Metadata = {
  title: 'Choose a new Vestiq password',
  // The address of this page holds the secret token, so the browser must not pass it on.
  referrer: 'no-referrer',
};

export default async function ResetPasswordPage({ searchParams }: PageProps<'/reset-password'>) {
  const { token } = await searchParams;

  return (
    <AuthPage title="Choose a new password" logoTestId="reset-logo">
      {typeof token === 'string' && token ? (
        <ResetPasswordForm token={token} />
      ) : (
        <LinkProblem message="This reset link is not complete" />
      )}
    </AuthPage>
  );
}
