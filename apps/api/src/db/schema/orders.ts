import { FULFILMENT_TYPES, ORDER_CHANNELS, ORDER_STATUSES } from '@storeflow/shared';
import { sql } from 'drizzle-orm';
import { check, index, integer, jsonb, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { variants } from './catalog.js';
import { createdAt, id, oneOf, tenantFk, tenantKey, updatedAt } from './columns.js';
// orders.ts and fulfilment.ts import each other. That is safe: Drizzle reads the links only after both load.
import { shipments } from './fulfilment.js';
import { retailerId, stores, users } from './identity.js';

/** The copy of an address kept on an order. */
export interface DeliveryAddress {
  recipientName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
}

/** Address book. Orders copy the address instead of linking here, so rows can be edited or deleted. */
export const customerAddresses = pgTable(
  'customer_addresses',
  {
    id: id(),
    retailerId: retailerId(),
    customerId: uuid('customer_id').notNull(),
    recipientName: text('recipient_name').notNull(),
    phone: text('phone').notNull(),
    line1: text('line1').notNull(),
    line2: text('line2'),
    city: text('city').notNull(),
    state: text('state').notNull(),
    pincode: text('pincode').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantFk('customer_addresses_customer_fk', t, t.customerId, users),
    index('customer_addresses_customer_idx').on(t.customerId),
  ],
);

export const carts = pgTable(
  'carts',
  {
    id: id(),
    retailerId: retailerId(),
    customerId: uuid('customer_id').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantKey('carts_retailer_id_unique', t),
    tenantFk('carts_customer_fk', t, t.customerId, users),
    unique('carts_customer_unique').on(t.customerId),
  ],
);

/** No price here: the cart always shows the current price. Never reserves stock. */
export const cartItems = pgTable(
  'cart_items',
  {
    id: id(),
    retailerId: retailerId(),
    cartId: uuid('cart_id').notNull(),
    variantId: uuid('variant_id').notNull(),
    quantity: integer('quantity').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantFk('cart_items_cart_fk', t, t.cartId, carts),
    tenantFk('cart_items_variant_fk', t, t.variantId, variants),
    unique('cart_items_cart_variant_unique').on(t.cartId, t.variantId),
    check('cart_items_quantity_check', sql`${t.quantity} > 0`),
  ],
);

export const orders = pgTable(
  'orders',
  {
    id: id(),
    retailerId: retailerId(),
    // Null only inside the checkout transaction, which sets it as its last step (Rule 1).
    orderNumber: integer('order_number'),
    customerId: uuid('customer_id'), // null = walk-in customer
    channel: text('channel', { enum: ORDER_CHANNELS }).notNull(),
    fulfilmentType: text('fulfilment_type', { enum: FULFILMENT_TYPES }).notNull(),
    // Roll-up of the order's shipments. Never set it directly (ARCHITECTURE.md section 7).
    status: text('status', { enum: ORDER_STATUSES }).notNull().default('CONFIRMED'),
    deliveryAddress: jsonb('delivery_address').$type<DeliveryAddress>(),
    deliveryPincode: text('delivery_pincode'),
    pickupStoreId: uuid('pickup_store_id'),
    totalMinor: integer('total_minor').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    requestHash: text('request_hash').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantKey('orders_retailer_id_unique', t),
    tenantFk('orders_customer_fk', t, t.customerId, users),
    tenantFk('orders_pickup_store_fk', t, t.pickupStoreId, stores),
    unique('orders_retailer_order_number_unique').on(t.retailerId, t.orderNumber),
    unique('orders_retailer_idempotency_key_unique').on(t.retailerId, t.idempotencyKey),
    index('orders_customer_idx').on(t.customerId, t.createdAt),
    index('orders_retailer_created_idx').on(t.retailerId, t.createdAt),
    check('orders_channel_check', oneOf(t.channel, ORDER_CHANNELS)),
    check('orders_fulfilment_type_check', oneOf(t.fulfilmentType, FULFILMENT_TYPES)),
    check('orders_status_check', oneOf(t.status, ORDER_STATUSES)),
    check('orders_total_check', sql`${t.totalMinor} >= 0`),
    check('orders_web_customer_check', sql`${t.channel} <> 'WEB' or ${t.customerId} is not null`),
    check('orders_pos_pickup_check', sql`${t.channel} <> 'POS' or ${t.fulfilmentType} = 'PICKUP'`),
    // Delivery has an address and no pickup store; pickup is the other way round.
    check(
      'orders_destination_check',
      sql`case ${t.fulfilmentType}
        when 'DELIVERY' then ${t.deliveryAddress} is not null and ${t.deliveryPincode} is not null and ${t.pickupStoreId} is null
        else ${t.deliveryAddress} is null and ${t.deliveryPincode} is null and ${t.pickupStoreId} is not null
      end`,
    ),
  ],
);

/** sku, name, size, colour and price are copies, so later catalog changes do not alter old orders. */
export const orderLines = pgTable(
  'order_lines',
  {
    id: id(),
    retailerId: retailerId(),
    orderId: uuid('order_id').notNull(),
    variantId: uuid('variant_id').notNull(),
    sku: text('sku').notNull(),
    name: text('name').notNull(),
    size: text('size').notNull(),
    colour: text('colour').notNull(),
    quantity: integer('quantity').notNull(),
    unitPriceMinor: integer('unit_price_minor').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    tenantKey('order_lines_retailer_id_unique', t),
    tenantFk('order_lines_order_fk', t, t.orderId, orders),
    tenantFk('order_lines_variant_fk', t, t.variantId, variants),
    unique('order_lines_order_variant_unique').on(t.orderId, t.variantId),
    index('order_lines_variant_idx').on(t.variantId),
    check('order_lines_quantity_check', sql`${t.quantity} > 0`),
    check('order_lines_unit_price_check', sql`${t.unitPriceMinor} > 0`),
  ],
);

/** History of an order and its shipments. Rows are only added, so no updated_at. */
export const orderEvents = pgTable(
  'order_events',
  {
    id: id(),
    retailerId: retailerId(),
    orderId: uuid('order_id').notNull(),
    shipmentId: uuid('shipment_id'), // null = about the whole order
    event: text('event').notNull(),
    fromStatus: text('from_status'),
    toStatus: text('to_status'),
    actorUserId: uuid('actor_user_id'), // null = done by the system
    note: text('note'),
    createdAt: createdAt(),
  },
  (t) => [
    tenantFk('order_events_order_fk', t, t.orderId, orders),
    tenantFk('order_events_shipment_fk', t, t.shipmentId, shipments),
    tenantFk('order_events_actor_fk', t, t.actorUserId, users),
    index('order_events_order_idx').on(t.orderId, t.createdAt),
  ],
);
