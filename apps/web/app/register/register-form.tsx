'use client';

import { useMutation } from '@tanstack/react-query';
import { type RegisterInput, registerSchema } from '@vestiq/shared/browser';
import { useRouter } from 'next/navigation';
import { type SubmitEvent, useRef, useState } from 'react';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { ApiError, postApi } from '@/lib/api';
import { focusFirstError, getFieldErrors, useIsReady } from '@/lib/form';

export function RegisterForm() {
  const router = useRouter();
  const isReady = useIsReady();
  const form = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<ReturnType<typeof getFieldErrors>>({});
  const register = useMutation({
    mutationFn: (input: RegisterInput) => postApi<void>('/auth/register', input),
    onSuccess: () => router.replace('/login?registered=1'),
    onError: (error) => {
      // Only the API knows if an email is taken. Show that beside the field too.
      if (error instanceof ApiError) showFieldErrors(error.fields);
    },
  });

  function showFieldErrors(found: typeof errors) {
    setErrors(found);
    focusFirstError(form.current!, found);
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = registerSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!result.success) {
      register.reset();
      showFieldErrors(getFieldErrors(result.error));
      return;
    }
    setErrors({});
    register.mutate(result.data);
  }

  const hasFieldErrors = Object.keys(errors).length > 0;
  return (
    // method="post": if JavaScript has not loaded yet, the password must not end up in the URL.
    <form ref={form} method="post" noValidate onSubmit={handleSubmit} className="space-y-5">
      <FormField
        label="Name"
        name="name"
        autoComplete="name"
        data-testid="register-name"
        error={errors.name}
      />
      <FormField
        label="Email"
        name="email"
        type="email"
        autoComplete="username" // as on the login page, so password managers save it with the password
        data-testid="register-email"
        error={errors.email}
      />
      <FormField
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        data-testid="register-password"
        hint="At least 8 characters."
        error={errors.password}
      />
      <FormField
        label="Confirm password"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        data-testid="register-confirm-password"
        error={errors.confirmPassword}
      />
      {register.error && !hasFieldErrors && (
        <p
          role="alert"
          data-testid="register-error"
          className="text-destructive text-sm font-medium"
        >
          {register.error.message}
        </p>
      )}
      <Button
        type="submit"
        data-testid="register-submit"
        // Stays off after success too, until the next page is there.
        disabled={!isReady || register.isPending || register.isSuccess}
        className="h-11 w-full text-base"
      >
        {register.isPending || register.isSuccess ? 'Creating account…' : 'Create Account'}
      </Button>
    </form>
  );
}
