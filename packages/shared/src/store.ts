import { z } from 'zod';
import { STORE_TYPES } from './enums.js';
import { phoneSchema } from './profile.js';

/** Required text on one line. `missing` is the message when it is empty or not sent. */
const requiredText = (missing: string, maxLength: number) =>
  z
    .string(missing)
    .trim()
    .min(1, missing)
    .max(maxLength, `Use at most ${maxLength} characters`)
    // Invisible characters such as line breaks. Postgres refuses to store some of them.
    .regex(/^\P{Cc}*$/u, 'This contains characters that are not allowed');

/** What the Add Store form sends. The API and the form both check it with this. */
export const storeSchema = z.object({
  // Saved in capitals, so "rsp" and "RSP" are the same code.
  code: z
    .string('Enter a store code')
    .trim()
    .toUpperCase()
    .min(1, 'Enter a store code')
    .regex(/^[A-Z0-9][A-Z0-9-]{1,9}$/, 'Use 2 to 10 letters, digits or hyphens, for example RSP'),
  name: requiredText('Enter a store name', 100),
  type: z.enum(STORE_TYPES, 'Choose store or warehouse'),
  address: requiredText('Enter an address', 300),
  // An Indian pincode never starts with 0. Only the API knows if it really exists.
  pincode: z
    .string('Enter a pincode')
    .trim()
    .min(1, 'Enter a pincode')
    .regex(/^[1-9]\d{5}$/, 'Enter a 6-digit pincode, for example 641002'),
  phone: phoneSchema,
  canShip: z.boolean('Choose if this location ships orders'),
  canPickup: z.boolean('Choose if customers can pick up orders here'),
});

/** The checked values: `code` is in capitals, `phone` is a clean number or null. */
export type StoreInput = z.infer<typeof storeSchema>;

/** A store, as `GET /stores` and `POST /stores` return it. */
export interface Store extends StoreInput {
  id: string;
  isActive: boolean;
}
