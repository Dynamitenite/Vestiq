'use client';

import { useMutation } from '@tanstack/react-query';
import { homePageFor, type LoginInput, loginSchema, type UserRole } from '@vestiq/shared/browser';
import { useRouter } from 'next/navigation';
import { type ComponentProps, type SubmitEvent, useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { postApi } from '@/lib/api';

type FieldErrors = Partial<Record<keyof LoginInput, string>>;

const neverChanges = () => () => {};

export function LoginForm() {
  const router = useRouter();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  // False until the browser has loaded the code of this form. Before that, a click would do nothing.
  const isReady = useSyncExternalStore(
    neverChanges,
    () => true,
    () => false,
  );
  const login = useMutation({
    mutationFn: (input: LoginInput) => postApi<{ role: UserRole }>('/auth/login', input),
    onSuccess: ({ role }) => router.replace(homePageFor(role)),
  });

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = loginSchema.safeParse(Object.fromEntries(new FormData(form)));
    if (!result.success) {
      const errors: FieldErrors = {};
      for (const issue of result.error.issues) {
        errors[issue.path[0] as keyof LoginInput] ??= issue.message;
      }
      setFieldErrors(errors);
      login.reset();
      form.querySelector<HTMLInputElement>(errors.email ? '#email' : '#password')?.focus();
      return;
    }
    setFieldErrors({});
    login.mutate(result.data);
  }

  return (
    // method="post": if JavaScript has not loaded yet, the password must not end up in the URL.
    <form method="post" noValidate onSubmit={handleSubmit} className="space-y-5">
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="username"
        error={fieldErrors.email}
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        error={fieldErrors.password}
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

function Field({
  label,
  name,
  error,
  ...input
}: ComponentProps<'input'> & { label: string; name: string; error?: string }) {
  const errorId = `${name}-error`;
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        data-testid={`login-${name}`}
        aria-invalid={!!error}
        aria-describedby={error && errorId}
        className="h-11"
        {...input}
      />
      {error && (
        <p id={errorId} data-testid={`login-${name}-error`} className="text-destructive text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
