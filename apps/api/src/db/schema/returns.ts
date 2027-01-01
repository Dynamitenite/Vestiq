import {
  REFUND_OUTCOMES,
  RETURN_CONDITIONS,
  RETURN_REASONS,
  RETURN_STATUSES,
} from '@storeflow/shared';
import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { createdAt, id, oneOf, tenantFk, tenantKey, timestamptz, updatedAt } from './columns.js';
import { retailerId, stores, users } from './identity.js';
import { orderLines, orders } from './orders.js';

export const returns = pgTable(
  'returns',
  {
    id: id(),
    retailerId: retailerId(),
    orderId: uuid('order_id').notNull(),
    status: text('status', { enum: RETURN_STATUSES }).notNull().default('REQUESTED'),
    reason: text('reason', { enum: RETURN_REASONS }).notNull(),
    requestedBy: uuid('requested_by').notNull(),
    receivingStoreId: uuid('receiving_store_id'), // can differ from the store that shipped it
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantKey('returns_retailer_id_unique', t),
    tenantFk('returns_order_fk', t, t.orderId, orders),
    tenantFk('returns_requested_by_fk', t, t.requestedBy, users),
    tenantFk('returns_receiving_store_fk', t, t.receivingStoreId, stores),
    index('returns_order_idx').on(t.orderId),
    index('returns_status_idx').on(t.retailerId, t.status, t.createdAt),
    check('returns_status_check', oneOf(t.status, RETURN_STATUSES)),
    check('returns_reason_check', oneOf(t.reason, RETURN_REASONS)),
    // Once the goods have arrived, we must know where they are.
    check(
      'returns_receiving_store_check',
      sql`${t.status} in ('REQUESTED', 'APPROVED', 'REJECTED') or ${t.receivingStoreId} is not null`,
    ),
  ],
);

export const returnLines = pgTable(
  'return_lines',
  {
    id: id(),
    retailerId: retailerId(),
    returnId: uuid('return_id').notNull(),
    orderLineId: uuid('order_line_id').notNull(),
    quantity: integer('quantity').notNull(),
    condition: text('condition', { enum: RETURN_CONDITIONS }), // null until inspected
    restockedAt: timestamptz('restocked_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantFk('return_lines_return_fk', t, t.returnId, returns),
    tenantFk('return_lines_order_line_fk', t, t.orderLineId, orderLines),
    unique('return_lines_return_order_line_unique').on(t.returnId, t.orderLineId),
    index('return_lines_order_line_idx').on(t.orderLineId),
    check('return_lines_quantity_check', sql`${t.quantity} > 0`),
    check('return_lines_condition_check', oneOf(t.condition, RETURN_CONDITIONS)),
    // "is not distinct from" also rejects restocking before inspection, when condition is null.
    check(
      'return_lines_restocked_check',
      sql`${t.restockedAt} is null or ${t.condition} is not distinct from 'RESTOCKABLE'`,
    ),
  ],
);

/** Only records what staff decided (US-69). */
export const refunds = pgTable(
  'refunds',
  {
    id: id(),
    retailerId: retailerId(),
    returnId: uuid('return_id').notNull(),
    outcome: text('outcome', { enum: REFUND_OUTCOMES }).notNull(),
    amountMinor: integer('amount_minor').notNull(),
    note: text('note'), // for example: paid in cash at the store
    recordedBy: uuid('recorded_by').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantFk('refunds_return_fk', t, t.returnId, returns),
    tenantFk('refunds_recorded_by_fk', t, t.recordedBy, users),
    unique('refunds_return_unique').on(t.returnId),
    check('refunds_outcome_check', oneOf(t.outcome, REFUND_OUTCOMES)),
    check(
      'refunds_amount_check',
      sql`case ${t.outcome} when 'REFUNDED' then ${t.amountMinor} > 0 else ${t.amountMinor} = 0 end`,
    ),
  ],
);
