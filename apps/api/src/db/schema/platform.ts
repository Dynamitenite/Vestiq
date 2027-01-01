import { NOTIFICATION_CHANNELS, NOTIFICATION_STATUSES } from '@storeflow/shared';
import { sql } from 'drizzle-orm';
import { check, index, jsonb, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { createdAt, id, oneOf, tenantFk, timestamptz, updatedAt } from './columns.js';
import { retailerId, users } from './identity.js';

/** Remembers requests that move stock, so a repeat gets the first answer. Orders keep their own key. */
export const idempotencyKeys = pgTable(
  'idempotency_keys',
  {
    id: id(),
    retailerId: retailerId(),
    scope: text('scope').notNull(), // the action, for example transfer.dispatch
    key: text('key').notNull(),
    requestHash: text('request_hash').notNull(),
    response: jsonb('response'), // null until the request has finished
    expiresAt: timestamptz('expires_at').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique('idempotency_keys_retailer_scope_key_unique').on(t.retailerId, t.scope, t.key),
    index('idempotency_keys_expires_idx').on(t.expiresAt),
  ],
);

/** Who changed roles, prices, store status or settings. Rows are only added, so no updated_at. */
export const auditLog = pgTable(
  'audit_log',
  {
    id: id(),
    retailerId: retailerId(),
    actorUserId: uuid('actor_user_id'), // null = done by the system
    action: text('action').notNull(),
    // Can point at any table, so it cannot be a foreign key.
    entity: text('entity').notNull(),
    entityId: uuid('entity_id').notNull(),
    // Only the changed fields. Never put password or token hashes here.
    before: jsonb('before'),
    after: jsonb('after'),
    createdAt: createdAt(),
  },
  (t) => [
    tenantFk('audit_log_actor_fk', t, t.actorUserId, users),
    index('audit_log_retailer_created_idx').on(t.retailerId, t.createdAt),
    index('audit_log_entity_idx').on(t.entityId, t.createdAt),
  ],
);

/** Messages to send. The text is not stored, because it can contain a secret reset or invite link. */
export const notifications = pgTable(
  'notifications',
  {
    id: id(),
    retailerId: retailerId(),
    recipient: text('recipient').notNull(), // email or phone; an invited person has no user row yet
    channel: text('channel', { enum: NOTIFICATION_CHANNELS }).notNull(),
    template: text('template').notNull(),
    // For example order-confirmed:<order id>. Stops a job that runs twice from sending twice.
    dedupeKey: text('dedupe_key').notNull(),
    status: text('status', { enum: NOTIFICATION_STATUSES }).notNull().default('PENDING'),
    sentAt: timestamptz('sent_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique('notifications_retailer_channel_dedupe_unique').on(t.retailerId, t.channel, t.dedupeKey),
    index('notifications_status_idx').on(t.status, t.createdAt),
    check('notifications_channel_check', oneOf(t.channel, NOTIFICATION_CHANNELS)),
    check('notifications_status_check', oneOf(t.status, NOTIFICATION_STATUSES)),
    check('notifications_sent_check', sql`(${t.status} = 'SENT') = (${t.sentAt} is not null)`),
  ],
);
