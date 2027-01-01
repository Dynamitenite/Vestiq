import { useSyncExternalStore } from 'react';

const neverChanges = () => () => {};

/** False until the browser has loaded the code of the page. Before that, a click would do nothing. */
export function useIsReady(): boolean {
  return useSyncExternalStore(
    neverChanges,
    () => true,
    () => false,
  );
}

/** The first message for each wrong field, from a failed `schema.safeParse(...)`. */
export function getFieldErrors(error: {
  issues: readonly { path: PropertyKey[]; message: string }[];
}): Record<string, string | undefined> {
  const errors: Record<string, string | undefined> = {};
  for (const { path, message } of error.issues) errors[String(path[0])] ??= message;
  return errors;
}

/** Moves the cursor to the first wrong field, so the user can correct it at once. */
export function focusFirstError(form: HTMLFormElement, errors: Record<string, unknown>): void {
  const [name] = Object.keys(errors);
  if (name) form.querySelector<HTMLInputElement>(`[name="${name}"]`)?.focus();
}
