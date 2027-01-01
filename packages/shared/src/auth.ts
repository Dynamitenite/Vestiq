import { z } from 'zod';
import type { UserRole } from './enums.js';

/** What the login form sends. The API and the form both check it with this. */
export const loginSchema = z.object({
  // Emails are stored in lower case, so "Asha@Example.com " must find asha@example.com.
  email: z
    .string('Enter your email')
    .trim()
    .toLowerCase()
    .min(1, 'Enter your email')
    .pipe(z.email('Enter a valid email address').max(254, 'This email is too long')),
  // Never trimmed: a space can be part of a password. The limit stops huge inputs being hashed.
  password: z
    .string('Enter your password')
    .min(1, 'Enter your password')
    .max(200, 'This password is too long'),
});

export type LoginInput = z.infer<typeof loginSchema>;

/** The signed-in user, as `GET /me` returns it. */
export interface Me {
  id: string;
  email: string;
  name: string;
  /** Like +919876543210, or null if the user has not given one. */
  phone: string | null;
  role: UserRole;
  /** The stores a manager or staff member is assigned to. */
  storeIds: string[];
}
