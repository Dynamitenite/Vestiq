'use client';

import { useMutation } from '@tanstack/react-query';
import { type ForgotPasswordInput, forgotPasswordSchema } from '@vestiq/shared/browser';
import { type SubmitEvent, useState } from 'react';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { postApi } from '@/lib/api';
import { focusFirstError, getFieldErrors, useIsReady } from '@/lib/form';

export function ForgotPasswordForm() {
  const isReady = useIsReady();
  const [errors, setErrors] = useState<ReturnType<typeof getFieldErrors>>({});
  const forgot = useMutation({
    mutationFn: (input: ForgotPasswordInput) => postApi<void>('/auth/password/forgot', input),
  });

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = forgotPasswordSchema.safeParse(Object.fromEntries(new FormData(form)));
    if (!result.success) {
      const found = getFieldErrors(result.error);
      setErrors(found);
      forgot.reset();
      focusFirstError(form, found);
      return;
    }
    setErrors({});
    forgot.mutate(result.data);
  }

  if (forgot.isSuccess) {
    return (
      // "If", because this page must not show whether the account exists. The API does not say.
      <p
        role="status"
        data-testid="forgot-sent"
        className="bg-secondary rounded-md px-4 py-3 text-sm font-medium"
      >
        If this email has an account, we have sent it a link to choose a new password. The link
        works for 30 minutes.
      </p>
    );
  }

  return (
    <form method="post" noValidate onSubmit={handleSubmit} className="space-y-5">
      <FormField
        label="Email"
        name="email"
        type="email"
        autoComplete="username"
        data-testid="forgot-email"
        hint="We will send a link to this address."
        error={errors.email}
      />
      {forgot.error && (
        <p role="alert" data-testid="forgot-error" className="text-destructive text-sm font-medium">
          {forgot.error.message}
        </p>
      )}
      <Button
        type="submit"
        data-testid="forgot-submit"
        disabled={!isReady || forgot.isPending}
        className="h-11 w-full text-base"
      >
        {forgot.isPending ? 'Sending…' : 'Send link'}
      </Button>
    </form>
  );
}
