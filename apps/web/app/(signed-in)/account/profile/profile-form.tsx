'use client';

import { useMutation } from '@tanstack/react-query';
import { type Me, type ProfileInput, profileSchema } from '@vestiq/shared/browser';
import { useRouter } from 'next/navigation';
import { type SubmitEvent, useRef, useState } from 'react';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { patchApi } from '@/lib/api';
import { focusFirstError, getFieldErrors, useIsReady } from '@/lib/form';

export function ProfileForm({ name, phone }: ProfileInput) {
  const router = useRouter();
  const isReady = useIsReady();
  const nameInput = useRef<HTMLInputElement>(null);
  const phoneInput = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<ReturnType<typeof getFieldErrors>>({});
  const save = useMutation({
    mutationFn: (input: ProfileInput) => patchApi<Me>('/me', input),
    // Loads the page data again, so the name in the header changes too.
    onSuccess: () => router.refresh(),
  });

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = profileSchema.safeParse(Object.fromEntries(new FormData(form)));
    if (!result.success) {
      const found = getFieldErrors(result.error);
      setErrors(found);
      save.reset();
      focusFirstError(form, found);
      return;
    }
    setErrors({});
    // Show the values as they will be saved: "98765 43210" becomes +919876543210.
    nameInput.current!.value = result.data.name;
    phoneInput.current!.value = result.data.phone ?? '';
    save.mutate(result.data);
  }

  return (
    <form
      method="post" // if JavaScript has not loaded yet, the values must not end up in the URL
      noValidate
      onSubmit={handleSubmit}
      onChange={() => save.reset()} // "saved" is no longer true once something is edited
      className="space-y-5"
    >
      <FormField
        ref={nameInput}
        label="Name"
        name="name"
        autoComplete="name"
        defaultValue={name}
        data-testid="profile-name"
        error={errors.name}
      />
      <FormField
        ref={phoneInput}
        label="Phone number (optional)"
        name="phone"
        type="tel"
        autoComplete="tel"
        defaultValue={phone ?? ''}
        data-testid="profile-phone"
        hint="Store staff use it to contact you about your orders."
        error={errors.phone}
      />
      {save.error && (
        <p role="alert" data-testid="profile-error" className="text-destructive text-sm">
          {save.error.message}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <Button
          type="submit"
          data-testid="profile-submit"
          disabled={!isReady || save.isPending}
          className="h-11 px-6 text-base"
        >
          {save.isPending ? 'Saving…' : 'Save changes'}
        </Button>
        {/* Always on the page, so screen readers notice when the text appears. */}
        <p role="status" data-testid="profile-saved" className="text-sm font-medium">
          {save.isSuccess && 'Your changes are saved'}
        </p>
      </div>
    </form>
  );
}
