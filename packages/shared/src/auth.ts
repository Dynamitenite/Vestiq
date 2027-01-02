import { z } from 'zod';
import type { UserRole } from './enums.js';
import { nameSchema } from './profile.js';

// Emails are stored in lower case, so "Asha@Example.com " must find asha@example.com.
const emailSchema = z
  .string('Enter your email')
  .trim()
  .toLowerCase()
  .min(1, 'Enter your email')
  .pipe(z.email('Enter a valid email address').max(254, 'This email is too long'));

/** What the login form sends. The API and the form both check it with this. */
export const loginSchema = z.object({
  email: emailSchema,
  // Never trimmed: a space can be part of a password. The limit stops huge inputs being hashed.
  password: z
    .string('Enter your password')
    .min(1, 'Enter your password')
    .max(200, 'This password is too long'),
});

export type LoginInput = z.infer<typeof loginSchema>;

/** What the registration form sends. The API and the form both check it with this. */
export const registerSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    // Never trimmed, like at login. Length protects better than forced symbols or capitals.
    password: z
      .string('Choose a password')
      .min(8, 'Use at least 8 characters')
      .max(200, 'This password is too long'),
    confirmPassword: z.string('Enter the password again'),
  })
  .refine((input) => input.password === input.confirmPassword, {
    path: ['confirmPassword'],
    message: 'The passwords do not match',
  });

export type RegisterInput = z.infer<typeof registerSchema>;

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
