import type { ApiErrorBody, ErrorCode } from '@vestiq/shared/browser';

/** A failed API call. `message` can be shown to the user. */
export class ApiError extends Error {
  override readonly name = 'ApiError';

  constructor(
    message: string,
    readonly code?: ErrorCode,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
  }

  /** The message for each wrong field, if the API named any. */
  get fields(): Record<string, string | undefined> {
    return (this.details.fields ?? {}) as Record<string, string | undefined>;
  }
}

export const postApi = <T>(path: string, body?: object) => callApi<T>('POST', path, body);
export const patchApi = <T>(path: string, body: object) => callApi<T>('PATCH', path, body);

/** Calls the API from the browser. The session cookie is sent automatically. */
async function callApi<T>(method: string, path: string, body?: object): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      ...(body && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    });
  } catch {
    throw new ApiError('Vestiq cannot be reached. Check your connection and try again.');
  }
  // Not JSON when the answer is empty, or when the API itself is down.
  const data: unknown = await response.json().catch(() => undefined);
  if (response.ok) return data as T;

  const error = (data as Partial<ApiErrorBody> | undefined)?.error;
  if (!error) throw new ApiError('Vestiq is not available right now. Try again in a minute.');
  throw new ApiError(error.message, error.code, error.details);
}
