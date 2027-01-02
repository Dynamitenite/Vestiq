import Link from 'next/link';

/** Says what is wrong with the reset link, and where to get a new one. */
export function LinkProblem({ message }: { message: string }) {
  return (
    <div role="alert" className="space-y-2 text-sm font-medium">
      <p data-testid="reset-link-error" className="text-destructive">
        {message}
      </p>
      <Link
        href="/forgot-password"
        data-testid="reset-new-link"
        className="inline-block underline underline-offset-4"
      >
        Ask for a new link
      </Link>
    </div>
  );
}
