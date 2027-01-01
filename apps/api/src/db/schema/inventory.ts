import {
  LOW_STOCK_ALERT_STATUSES,
  STOCK_COUNT_STATUSES,
  STOCK_MOVEMENT_TYPES,
  STOCK_REFERENCE_TYPES,
  STOCK_TRANSFER_STATUSES,
} from '@storeflow/shared';
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { variants } from './catalog.js';
import { createdAt, id, oneOf, tenantFk, tenantKey, timestamptz, updatedAt } from './columns.js';
import { retailerId, stores, users } from './identity.js';

/** Current stock. Only InventoryService writes this, always together with stock_movements. */
export const stockLevels = pgTable(
  'stock_levels',
  {
    id: id(),
    retailerId: retailerId(),
    variantId: uuid('variant_id').notNull(),
    storeId: uuid('store_id').notNull(),
    onHand: integer('on_hand').notNull().default(0),
    reserved: integer('reserved').notNull().default(0),
    safetyStock: integer('safety_stock').notNull().default(0),
    lowStockThreshold: integer('low_stock_threshold').notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantFk('stock_levels_variant_fk', t, t.variantId, variants),
    tenantFk('stock_levels_store_fk', t, t.storeId, stores),
    unique('stock_levels_variant_store_unique').on(t.variantId, t.storeId),
    index('stock_levels_store_idx').on(t.storeId),
    check(
      'stock_levels_quantity_check',
      sql`${t.onHand} >= 0 and ${t.reserved} >= 0 and ${t.reserved} <= ${t.onHand}`,
    ),
    check(
      'stock_levels_settings_check',
      sql`${t.safetyStock} >= 0 and ${t.lowStockThreshold} >= 0`,
    ),
  ],
);

/** Append-only ledger, so no updated_at. A trigger in the migration rejects UPDATE and DELETE. */
export const stockMovements = pgTable(
  'stock_movements',
  {
    id: id(),
    retailerId: retailerId(),
    variantId: uuid('variant_id').notNull(),
    storeId: uuid('store_id').notNull(),
    type: text('type', { enum: STOCK_MOVEMENT_TYPES }).notNull(),
    onHandDelta: integer('on_hand_delta').notNull(),
    reservedDelta: integer('reserved_delta').notNull(),
    onHandAfter: integer('on_hand_after').notNull(),
    reservedAfter: integer('reserved_after').notNull(),
    reason: text('reason'),
    // Points at different tables depending on the type, so it cannot be a foreign key.
    referenceType: text('reference_type', { enum: STOCK_REFERENCE_TYPES }),
    referenceId: uuid('reference_id'),
    actorUserId: uuid('actor_user_id'), // null = done by a background job
    createdAt: createdAt(),
  },
  (t) => [
    tenantFk('stock_movements_variant_fk', t, t.variantId, variants),
    tenantFk('stock_movements_store_fk', t, t.storeId, stores),
    tenantFk('stock_movements_actor_fk', t, t.actorUserId, users),
    index('stock_movements_variant_store_idx').on(t.variantId, t.storeId, t.createdAt),
    index('stock_movements_retailer_created_idx').on(t.retailerId, t.createdAt),
    index('stock_movements_reference_idx').on(t.referenceId),
    check('stock_movements_type_check', oneOf(t.type, STOCK_MOVEMENT_TYPES)),
    check('stock_movements_reference_type_check', oneOf(t.referenceType, STOCK_REFERENCE_TYPES)),
    check(
      'stock_movements_reference_pair_check',
      sql`(${t.referenceType} is null) = (${t.referenceId} is null)`,
    ),
    check('stock_movements_not_empty_check', sql`${t.onHandDelta} <> 0 or ${t.reservedDelta} <> 0`),
    check(
      'stock_movements_after_check',
      sql`${t.onHandAfter} >= 0 and ${t.reservedAfter} >= 0 and ${t.reservedAfter} <= ${t.onHandAfter}`,
    ),
    check(
      'stock_movements_adjustment_reason_check',
      sql`${t.type} <> 'ADJUSTMENT' or ${t.reason} is not null`,
    ),
  ],
);

export const suppliers = pgTable(
  'suppliers',
  {
    id: id(),
    retailerId: retailerId(),
    name: text('name').notNull(),
    contact: text('contact'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantKey('suppliers_retailer_id_unique', t),
    unique('suppliers_retailer_name_unique').on(t.retailerId, t.name),
  ],
);

export const stockReceipts = pgTable(
  'stock_receipts',
  {
    id: id(),
    retailerId: retailerId(),
    storeId: uuid('store_id').notNull(),
    supplierId: uuid('supplier_id').notNull(),
    reference: text('reference').notNull(), // supplier invoice or delivery note number
    receivedBy: uuid('received_by').notNull(),
    receivedAt: timestamptz('received_at').notNull().defaultNow(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantKey('stock_receipts_retailer_id_unique', t),
    tenantFk('stock_receipts_store_fk', t, t.storeId, stores),
    tenantFk('stock_receipts_supplier_fk', t, t.supplierId, suppliers),
    tenantFk('stock_receipts_received_by_fk', t, t.receivedBy, users),
    index('stock_receipts_store_idx').on(t.storeId, t.receivedAt),
  ],
);

export const stockReceiptLines = pgTable(
  'stock_receipt_lines',
  {
    id: id(),
    retailerId: retailerId(),
    receiptId: uuid('receipt_id').notNull(),
    variantId: uuid('variant_id').notNull(),
    quantity: integer('quantity').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantFk('stock_receipt_lines_receipt_fk', t, t.receiptId, stockReceipts),
    tenantFk('stock_receipt_lines_variant_fk', t, t.variantId, variants),
    unique('stock_receipt_lines_receipt_variant_unique').on(t.receiptId, t.variantId),
    check('stock_receipt_lines_quantity_check', sql`${t.quantity} > 0`),
  ],
);

export const stockTransfers = pgTable(
  'stock_transfers',
  {
    id: id(),
    retailerId: retailerId(),
    fromStoreId: uuid('from_store_id').notNull(),
    toStoreId: uuid('to_store_id').notNull(),
    status: text('status', { enum: STOCK_TRANSFER_STATUSES }).notNull().default('REQUESTED'),
    requestedBy: uuid('requested_by').notNull(),
    dispatchedAt: timestamptz('dispatched_at'),
    receivedAt: timestamptz('received_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantKey('stock_transfers_retailer_id_unique', t),
    tenantFk('stock_transfers_from_store_fk', t, t.fromStoreId, stores),
    tenantFk('stock_transfers_to_store_fk', t, t.toStoreId, stores),
    tenantFk('stock_transfers_requested_by_fk', t, t.requestedBy, users),
    index('stock_transfers_from_store_idx').on(t.fromStoreId, t.status),
    index('stock_transfers_to_store_idx').on(t.toStoreId, t.status),
    check('stock_transfers_status_check', oneOf(t.status, STOCK_TRANSFER_STATUSES)),
    check('stock_transfers_different_stores_check', sql`${t.fromStoreId} <> ${t.toStoreId}`),
  ],
);

export const stockTransferLines = pgTable(
  'stock_transfer_lines',
  {
    id: id(),
    retailerId: retailerId(),
    transferId: uuid('transfer_id').notNull(),
    variantId: uuid('variant_id').notNull(),
    quantityRequested: integer('quantity_requested').notNull(),
    quantityDispatched: integer('quantity_dispatched'), // null until dispatched
    quantityReceived: integer('quantity_received'), // null until received; dispatched - received = lost
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantFk('stock_transfer_lines_transfer_fk', t, t.transferId, stockTransfers),
    tenantFk('stock_transfer_lines_variant_fk', t, t.variantId, variants),
    unique('stock_transfer_lines_transfer_variant_unique').on(t.transferId, t.variantId),
    check('stock_transfer_lines_requested_check', sql`${t.quantityRequested} > 0`),
    check(
      'stock_transfer_lines_dispatched_check',
      sql`${t.quantityDispatched} between 0 and ${t.quantityRequested}`,
    ),
    // coalesce: receiving before dispatching counts as receiving more than 0, so it fails.
    check(
      'stock_transfer_lines_received_check',
      sql`${t.quantityReceived} between 0 and coalesce(${t.quantityDispatched}, 0)`,
    ),
  ],
);

export const stockCounts = pgTable(
  'stock_counts',
  {
    id: id(),
    retailerId: retailerId(),
    storeId: uuid('store_id').notNull(),
    status: text('status', { enum: STOCK_COUNT_STATUSES }).notNull().default('OPEN'),
    createdBy: uuid('created_by').notNull(),
    approvedBy: uuid('approved_by'),
    approvedAt: timestamptz('approved_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantKey('stock_counts_retailer_id_unique', t),
    tenantFk('stock_counts_store_fk', t, t.storeId, stores),
    tenantFk('stock_counts_created_by_fk', t, t.createdBy, users),
    tenantFk('stock_counts_approved_by_fk', t, t.approvedBy, users),
    index('stock_counts_store_idx').on(t.storeId, t.status),
    check('stock_counts_status_check', oneOf(t.status, STOCK_COUNT_STATUSES)),
  ],
);

export const stockCountLines = pgTable(
  'stock_count_lines',
  {
    id: id(),
    retailerId: retailerId(),
    countId: uuid('count_id').notNull(),
    variantId: uuid('variant_id').notNull(),
    countedQty: integer('counted_qty').notNull(),
    expectedQtyAtEntry: integer('expected_qty_at_entry').notNull(), // on_hand when counted (Rule 7)
    enteredAt: timestamptz('entered_at').notNull().defaultNow(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantFk('stock_count_lines_count_fk', t, t.countId, stockCounts),
    tenantFk('stock_count_lines_variant_fk', t, t.variantId, variants),
    unique('stock_count_lines_count_variant_unique').on(t.countId, t.variantId),
    check(
      'stock_count_lines_quantity_check',
      sql`${t.countedQty} >= 0 and ${t.expectedQtyAtEntry} >= 0`,
    ),
  ],
);

export const lowStockAlerts = pgTable(
  'low_stock_alerts',
  {
    id: id(),
    retailerId: retailerId(),
    variantId: uuid('variant_id').notNull(),
    storeId: uuid('store_id').notNull(),
    status: text('status', { enum: LOW_STOCK_ALERT_STATUSES }).notNull().default('OPEN'),
    clearedAt: timestamptz('cleared_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantFk('low_stock_alerts_variant_fk', t, t.variantId, variants),
    tenantFk('low_stock_alerts_store_fk', t, t.storeId, stores),
    // At most one open alert per variant and store, even if the job runs twice.
    uniqueIndex('low_stock_alerts_one_open_idx')
      .on(t.variantId, t.storeId)
      .where(sql`${t.status} = 'OPEN'`),
    index('low_stock_alerts_store_idx').on(t.storeId, t.status),
    check('low_stock_alerts_status_check', oneOf(t.status, LOW_STOCK_ALERT_STATUSES)),
  ],
);
