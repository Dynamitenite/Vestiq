'use client';

import { useMutation } from '@tanstack/react-query';
import { homePageFor, type LoginInput, loginSchema, type UserRole } from '@vestiq/shared/browser';
import { useRouter } from 'next/navigation';
import { type SubmitEvent, useState } from 'react';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { postApi } from '@/lib/api';
import { focusFirstError, getFieldErrors, useIsReady } from '@/lib/form';

export function LoginForm() {
  const router = useRouter();
  const isReady = useIsReady();
  const [errors, setErrors] = useState<ReturnType<typeof getFieldErrors>>({});
  const login = useMutation({
    mutationFn: (input: LoginInput) => postApi<{ role: UserRole }>('/auth/login', input),
    onSuccess: ({ role }) => router.replace(homePageFor(role)),
  });

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = loginSchema.safeParse(Object.fromEntries(new FormData(form)));
    if (!result.success) {
      const found = getFieldErrors(result.error);
      setErrors(found);
      login.reset();
      focusFirstError(form, found);
      return;
    }
    setErrors({});
    login.mutate(result.data);
  }

  return (
    // method="post": if JavaScript has not loaded yet, the password must not end up in the URL.
    <form method="post" noValidate onSubmit={handleSubmit} className="space-y-5">
      <FormField
        label="Email"
        name="email"
        type="email"
        autoComplete="username"
        data-testid="login-email"
        error={errors.email}
      />
      <FormField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        data-testid="login-password"
        error={errors.password}
      />
      {login.error && (
        <p role="alert" data-testid="login-error" className="text-destructive text-sm font-medium">
          {login.error.message}
        </p>
      )}
      <Button
        type="submit"
        data-testid="login-submit"
        // Stays off after success too, until the next page is there.
        disabled={!isReady || login.isPending || login.isSuccess}
        className="h-11 w-full text-base"
      >
        {login.isPending || login.isSuccess ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
