import type { ComponentProps } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/** A label, an input and its messages. The error gets the test id of the input plus "-error". */
export function FormField({
  label,
  name,
  hint,
  error,
  'data-testid': testId,
  ...input
}: ComponentProps<'input'> & {
  label: string;
  name: string;
  hint?: string;
  error?: string;
  'data-testid': string;
}) {
  const hintId = `${name}-hint`;
  const errorId = `${name}-error`;
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        data-testid={testId}
        aria-invalid={!!error}
        aria-describedby={[hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined}
        className="h-11"
        {...input}
      />
      {hint && (
        <p id={hintId} className="text-muted-foreground text-sm">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} data-testid={`${testId}-error`} className="text-destructive text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
