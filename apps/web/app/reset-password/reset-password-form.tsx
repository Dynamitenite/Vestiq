'use client';

import { useMutation } from '@tanstack/react-query';
import { type ResetPasswordInput, resetPasswordSchema } from '@vestiq/shared/browser';
import { useRouter } from 'next/navigation';
import { type SubmitEvent, useState } from 'react';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { ApiError, postApi } from '@/lib/api';
import { focusFirstError, getFieldErrors, useIsReady } from '@/lib/form';
import { LinkProblem } from './link-problem';

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const isReady = useIsReady();
  const [errors, setErrors] = useState<ReturnType<typeof getFieldErrors>>({});
  const reset = useMutation({
    mutationFn: (input: ResetPasswordInput) => postApi<void>('/auth/password/reset', input),
    // `replace` also takes the page with the token out of the browser's history.
    onSuccess: () => router.replace('/login?reset=1'),
  });

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    const result = resetPasswordSchema.safeParse({ ...fields, token });
    if (!result.success) {
      const found = getFieldErrors(result.error);
      setErrors(found);
      reset.reset();
      focusFirstError(form, found);
      return;
    }
    setErrors({});
    reset.mutate(result.data);
  }

  // The form was already checked here, so a 400 from the API is about the link.
  const linkIsBad = reset.error instanceof ApiError && reset.error.code === 'BAD_REQUEST';
  const linkError = errors.token ?? (linkIsBad ? reset.error?.message : undefined);
  return (
    // method="post": if JavaScript has not loaded yet, the password must not end up in the URL.
    <form method="post" noValidate onSubmit={handleSubmit} className="space-y-5">
      <FormField
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        data-testid="reset-password"
        hint="At least 8 characters."
        error={errors.password}
      />
      <FormField
        label="Confirm new password"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        data-testid="reset-confirm-password"
        error={errors.confirmPassword}
      />
      {linkError && <LinkProblem message={linkError} />}
      {reset.error && !linkIsBad && (
        <p role="alert" data-testid="reset-error" className="text-destructive text-sm font-medium">
          {reset.error.message}
        </p>
      )}
      <Button
        type="submit"
        data-testid="reset-submit"
        // Stays off after success too, until the next page is there.
        disabled={!isReady || reset.isPending || reset.isSuccess}
        className="h-11 w-full text-base"
      >
        {reset.isPending || reset.isSuccess ? 'Saving…' : 'Save new password'}
      </Button>
    </form>
  );
}
