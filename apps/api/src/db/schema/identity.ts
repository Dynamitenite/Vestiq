import { STORE_TYPES, USER_ROLES } from '@vestiq/shared';
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  pgTable,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, id, oneOf, tenantFk, tenantKey, timestamptz, updatedAt } from './columns.js';

export const retailers = pgTable(
  'retailers',
  {
    id: id(),
    name: text('name').notNull(),
    timezone: text('timezone').notNull().default('Asia/Kolkata'),
    allowSplitShipments: boolean('allow_split_shipments').notNull().default(false),
    // Take this as late as possible in checkout: it locks the row (ARCHITECTURE.md section 6, Rule 1).
    nextOrderNumber: integer('next_order_number').notNull().default(1),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [check('retailers_next_order_number_check', sql`${t.nextOrderNumber} >= 1`)],
);

/** The tenant column. Every table except pincodes has it. */
export const retailerId = () =>
  uuid('retailer_id')
    .notNull()
    .references(() => retailers.id);

export const users = pgTable(
  'users',
  {
    id: id(),
    retailerId: retailerId(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    name: text('name').notNull(),
    phone: text('phone'),
    role: text('role', { enum: USER_ROLES }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantKey('users_retailer_id_unique', t),
    unique('users_retailer_email_unique').on(t.retailerId, t.email),
    // Without this, A@x.com and a@x.com would be two accounts.
    check('users_email_lowercase_check', sql`${t.email} = lower(${t.email})`),
    check('users_role_check', oneOf(t.role, USER_ROLES)),
  ],
);

export const sessions = pgTable(
  'sessions',
  {
    id: id(),
    retailerId: retailerId(),
    userId: uuid('user_id').notNull(),
    // Hash only. The raw token goes to the user and is never stored.
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamptz('expires_at').notNull(),
    revokedAt: timestamptz('revoked_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantFk('sessions_user_fk', t, t.userId, users),
    index('sessions_user_idx').on(t.userId),
  ],
);

export const passwordResetTokens = pgTable(
  'password_reset_tokens',
  {
    id: id(),
    retailerId: retailerId(),
    userId: uuid('user_id').notNull(),
    // Hash only. The raw token goes to the user and is never stored.
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamptz('expires_at').notNull(),
    usedAt: timestamptz('used_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantFk('password_reset_tokens_user_fk', t, t.userId, users),
    index('password_reset_tokens_user_idx').on(t.userId),
  ],
);

export const invitations = pgTable(
  'invitations',
  {
    id: id(),
    retailerId: retailerId(),
    email: text('email').notNull(),
    role: text('role', { enum: USER_ROLES }).notNull(),
    // Postgres cannot put a foreign key on an array, so US-05 must check these ids.
    // A wrong retailer's store still fails on accept, when user_store_assignments is written.
    storeIds: uuid('store_ids').array().notNull(),
    // Hash only. The raw token goes to the user and is never stored.
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamptz('expires_at').notNull(),
    acceptedAt: timestamptz('accepted_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('invitations_retailer_email_idx').on(t.retailerId, t.email),
    check('invitations_email_lowercase_check', sql`${t.email} = lower(${t.email})`),
    check('invitations_role_check', sql`${oneOf(t.role, USER_ROLES)} and ${t.role} <> 'CUSTOMER'`),
  ],
);

export const stores = pgTable(
  'stores',
  {
    id: id(),
    retailerId: retailerId(),
    name: text('name').notNull(),
    code: text('code').notNull(),
    type: text('type', { enum: STORE_TYPES }).notNull(),
    address: text('address').notNull(),
    pincode: text('pincode').notNull(),
    phone: text('phone'),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    canShip: boolean('can_ship').notNull().default(true),
    canPickup: boolean('can_pickup').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantKey('stores_retailer_id_unique', t),
    unique('stores_retailer_code_unique').on(t.retailerId, t.code),
    // Without this, rsp and RSP would be two stores.
    check('stores_code_uppercase_check', sql`${t.code} = upper(${t.code})`),
    check('stores_type_check', oneOf(t.type, STORE_TYPES)),
  ],
);

export const userStoreAssignments = pgTable(
  'user_store_assignments',
  {
    id: id(),
    retailerId: retailerId(),
    userId: uuid('user_id').notNull(),
    storeId: uuid('store_id').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantFk('user_store_assignments_user_fk', t, t.userId, users),
    tenantFk('user_store_assignments_store_fk', t, t.storeId, stores),
    unique('user_store_assignments_user_store_unique').on(t.userId, t.storeId),
    index('user_store_assignments_store_idx').on(t.storeId),
  ],
);

/** Shared by all retailers, so it has no retailer_id. */
export const pincodes = pgTable('pincodes', {
  pincode: text('pincode').primaryKey(),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  city: text('city').notNull(),
  state: text('state').notNull(),
});
