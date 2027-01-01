import { SHIPMENT_STATUSES } from '@storeflow/shared';
import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { variants } from './catalog.js';
import { createdAt, id, oneOf, tenantFk, tenantKey, timestamptz, updatedAt } from './columns.js';
import { retailerId, stores, users } from './identity.js';
import { orderLines, orders } from './orders.js';

/** One parcel (or pickup) from one store. Fulfilment works on shipments, never on orders. */
export const shipments = pgTable(
  'shipments',
  {
    id: id(),
    retailerId: retailerId(),
    orderId: uuid('order_id').notNull(),
    storeId: uuid('store_id'), // null while no store can take it
    status: text('status', { enum: SHIPMENT_STATUSES }).notNull(),
    allocatedBy: uuid('allocated_by'), // null = chosen automatically
    claimedBy: uuid('claimed_by'),
    courierName: text('courier_name'),
    trackingNumber: text('tracking_number'),
    packedAt: timestamptz('packed_at'),
    dispatchedAt: timestamptz('dispatched_at'),
    deliveredAt: timestamptz('delivered_at'),
    failureReason: text('failure_reason'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantKey('shipments_retailer_id_unique', t),
    tenantFk('shipments_order_fk', t, t.orderId, orders),
    tenantFk('shipments_store_fk', t, t.storeId, stores),
    tenantFk('shipments_allocated_by_fk', t, t.allocatedBy, users),
    tenantFk('shipments_claimed_by_fk', t, t.claimedBy, users),
    index('shipments_order_idx').on(t.orderId),
    index('shipments_store_queue_idx').on(t.storeId, t.status, t.createdAt),
    index('shipments_status_idx').on(t.retailerId, t.status, t.createdAt),
    check('shipments_status_check', oneOf(t.status, SHIPMENT_STATUSES)),
    // A shipment can be cancelled with or without a store; every other status fixes it.
    check(
      'shipments_store_check',
      sql`case ${t.status}
        when 'UNALLOCATED' then ${t.storeId} is null
        when 'CANCELLED' then true
        else ${t.storeId} is not null
      end`,
    ),
  ],
);

export const shipmentLines = pgTable(
  'shipment_lines',
  {
    id: id(),
    retailerId: retailerId(),
    shipmentId: uuid('shipment_id').notNull(),
    orderLineId: uuid('order_line_id').notNull(),
    variantId: uuid('variant_id').notNull(),
    quantity: integer('quantity').notNull(),
    pickedQuantity: integer('picked_quantity').notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantFk('shipment_lines_shipment_fk', t, t.shipmentId, shipments),
    tenantFk('shipment_lines_order_line_fk', t, t.orderLineId, orderLines),
    tenantFk('shipment_lines_variant_fk', t, t.variantId, variants),
    unique('shipment_lines_shipment_order_line_unique').on(t.shipmentId, t.orderLineId),
    index('shipment_lines_order_line_idx').on(t.orderLineId),
    check('shipment_lines_quantity_check', sql`${t.quantity} > 0`),
    check('shipment_lines_picked_check', sql`${t.pickedQuantity} between 0 and ${t.quantity}`),
  ],
);
