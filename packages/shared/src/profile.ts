import { z } from 'zod';

// The prefix is optional, then the 10 digits of an Indian mobile number: the first is 6 to 9.
const INDIAN_MOBILE = /^(?:\+91|91|0)?([6-9]\d{9})$/;

/**
 * An optional Indian mobile number. People type it in many ways; it is always saved as
 * +919876543210. An empty one becomes null. It also accepts null, because a form cleans the values
 * with this rule and the API then checks the cleaned values again.
 */
export const phoneSchema = z
  .string('Enter a phone number, or leave it empty')
  .trim()
  .nullable()
  .transform((typed, context) => {
    if (!typed) return null;
    const number = INDIAN_MOBILE.exec(typed.replace(/[\s()-]/g, ''))?.[1];
    if (number) return `+91${number}`;
    context.addIssue('Enter a 10-digit Indian mobile number, for example 98765 43210');
    return z.NEVER;
  });

/** The name of a person. */
export const nameSchema = z
  .string('Enter your name')
  .trim()
  .min(1, 'Enter your name')
  .max(100, 'This name is too long')
  // Invisible characters such as line breaks. Postgres refuses to store some of them.
  .regex(/^\P{Cc}*$/u, 'This name contains characters that are not allowed');

/** What a customer can change about themselves. The API and the form both check it with this. */
export const profileSchema = z.object({
  name: nameSchema,
  phone: phoneSchema,
});

/** The checked values: `phone` is a clean number or null. */
export type ProfileInput = z.infer<typeof profileSchema>;
