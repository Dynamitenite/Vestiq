'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { postApi } from '@/lib/api';

export function SignOutButton() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const signOut = useMutation({
    mutationFn: () => postApi<void>('/auth/logout'),
    onSuccess: () => {
      // The next person on this computer must not see anything that was loaded before.
      queryClient.clear();
      router.replace('/login');
      router.refresh();
    },
  });

  return (
    <div className="flex items-center gap-3">
      {signOut.error && (
        <p role="alert" data-testid="sign-out-error" className="text-destructive text-sm">
          {signOut.error.message}
        </p>
      )}
      <Button
        variant="outline"
        data-testid="sign-out"
        disabled={signOut.isPending}
        onClick={() => signOut.mutate()}
      >
        Sign out
      </Button>
    </div>
  );
}
