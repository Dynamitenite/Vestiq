'use client';

import { useMutation } from '@tanstack/react-query';
import { type Store, type StoreInput, storeSchema } from '@vestiq/shared/browser';
import { useRouter } from 'next/navigation';
import { type ComponentProps, type SubmitEvent, useRef, useState } from 'react';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ApiError, postApi } from '@/lib/api';
import { focusFirstError, getFieldErrors, useIsReady } from '@/lib/form';

export function StoreForm() {
  const router = useRouter();
  const isReady = useIsReady();
  const form = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<ReturnType<typeof getFieldErrors>>({});
  const add = useMutation({
    mutationFn: (input: StoreInput) => postApi<Store>('/stores', input),
    onSuccess: () => router.replace('/admin/stores'),
    onError: (error) => {
      // Only the API knows if a code is taken or a pincode is unknown. Show that beside the field too.
      if (error instanceof ApiError) showFieldErrors(error.fields);
    },
  });

  function showFieldErrors(found: typeof errors) {
    setErrors(found);
    focusFirstError(form.current!, found);
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const typed = new FormData(event.currentTarget);
    const result = storeSchema.safeParse({
      ...Object.fromEntries(typed),
      // A browser sends a checkbox only when it is ticked.
      canShip: typed.has('canShip'),
      canPickup: typed.has('canPickup'),
    });
    if (!result.success) {
      add.reset();
      showFieldErrors(getFieldErrors(result.error));
      return;
    }
    setErrors({});
    add.mutate(result.data);
  }

  const hasFieldErrors = Object.keys(errors).length > 0;
  // autoComplete="off": the browser would suggest the admin's own name, address and phone.
  return (
    <form
      ref={form}
      method="post"
      noValidate
      autoComplete="off"
      onSubmit={handleSubmit}
      className="space-y-5"
    >
      <FormField
        label="Store code"
        name="code"
        data-testid="store-code"
        hint="2 to 10 letters, digits or hyphens, for example RSP. Saved in capitals."
        error={errors.code}
      />
      <FormField label="Name" name="name" data-testid="store-name" error={errors.name} />
      <div className="space-y-2">
        <Label htmlFor="type">Type</Label>
        <select
          id="type"
          name="type"
          data-testid="store-type"
          className="border-input focus-visible:border-ring focus-visible:ring-ring/50 h-11 w-full rounded-md border bg-transparent px-3 text-base shadow-xs outline-none focus-visible:ring-[3px] md:text-sm"
        >
          <option value="STORE">Store</option>
          <option value="WAREHOUSE">Warehouse</option>
        </select>
      </div>
      <FormField
        label="Address"
        name="address"
        data-testid="store-address"
        error={errors.address}
      />
      <FormField
        label="Pincode"
        name="pincode"
        inputMode="numeric"
        data-testid="store-pincode"
        error={errors.pincode}
      />
      <FormField
        label="Phone number (optional)"
        name="phone"
        type="tel"
        data-testid="store-phone"
        error={errors.phone}
      />
      <fieldset className="space-y-3">
        <legend className="mb-3 text-sm font-medium">Services</legend>
        <Checkbox label="Ships orders to customers" name="canShip" data-testid="store-can-ship" />
        <Checkbox
          label="Customers can pick up orders here"
          name="canPickup"
          data-testid="store-can-pickup"
        />
      </fieldset>
      {add.error && !hasFieldErrors && (
        <p role="alert" data-testid="store-error" className="text-destructive text-sm font-medium">
          {add.error.message}
        </p>
      )}
      <Button
        type="submit"
        data-testid="store-submit"
        // Stays off after success too, until the next page is there.
        disabled={!isReady || add.isPending || add.isSuccess}
        className="h-11 px-6 text-base"
      >
        {add.isPending || add.isSuccess ? 'Adding store…' : 'Add store'}
      </Button>
    </form>
  );
}

function Checkbox({ label, ...input }: ComponentProps<'input'> & { label: string }) {
  return (
    <label className="flex items-center gap-3 text-sm">
      <input type="checkbox" defaultChecked className="accent-primary size-5" {...input} />
      {label}
    </label>
  );
}
