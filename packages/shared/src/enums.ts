// Allowed values for role, type and status columns. The database CHECKs are built from these lists.

export const USER_ROLES = ['ADMIN', 'STORE_MANAGER', 'STORE_STAFF', 'CUSTOMER'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const STORE_TYPES = ['STORE', 'WAREHOUSE'] as const;
export type StoreType = (typeof STORE_TYPES)[number];

export const PRODUCT_GENDERS = ['MEN', 'WOMEN', 'UNISEX', 'BOYS', 'GIRLS'] as const;
export type ProductGender = (typeof PRODUCT_GENDERS)[number];

export const STOCK_MOVEMENT_TYPES = [
  'OPENING',
  'RECEIPT',
  'ADJUSTMENT',
  'RESERVE',
  'RELEASE',
  'SALE',
  'TRANSFER_OUT',
  'TRANSFER_IN',
  'RETURN_RESTOCK',
  'RTO_RESTOCK',
  'COUNT_CORRECTION',
] as const;
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

/** What caused a stock movement. */
export const STOCK_REFERENCE_TYPES = [
  'ORDER',
  'SHIPMENT',
  'RETURN',
  'STOCK_RECEIPT',
  'STOCK_TRANSFER',
  'STOCK_COUNT',
] as const;
export type StockReferenceType = (typeof STOCK_REFERENCE_TYPES)[number];

export const STOCK_TRANSFER_STATUSES = [
  'REQUESTED',
  'DISPATCHED',
  'RECEIVED',
  'CANCELLED',
] as const;
export type StockTransferStatus = (typeof STOCK_TRANSFER_STATUSES)[number];

export const STOCK_COUNT_STATUSES = ['OPEN', 'APPROVED', 'CANCELLED'] as const;
export type StockCountStatus = (typeof STOCK_COUNT_STATUSES)[number];

export const LOW_STOCK_ALERT_STATUSES = ['OPEN', 'CLEARED'] as const;
export type LowStockAlertStatus = (typeof LOW_STOCK_ALERT_STATUSES)[number];

export const ORDER_CHANNELS = ['WEB', 'POS'] as const;
export type OrderChannel = (typeof ORDER_CHANNELS)[number];

export const FULFILMENT_TYPES = ['DELIVERY', 'PICKUP'] as const;
export type FulfilmentType = (typeof FULFILMENT_TYPES)[number];

export const ORDER_STATUSES = [
  'CONFIRMED',
  'IN_FULFILMENT',
  'NEEDS_ATTENTION',
  'COMPLETED',
  'CANCELLED',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const SHIPMENT_STATUSES = [
  'UNALLOCATED',
  'RESERVED',
  'PICKING',
  'PACKED',
  'DISPATCHED',
  'DELIVERED',
  'DELIVERY_FAILED',
  'RETURNED_TO_STORE',
  'READY_FOR_PICKUP',
  'PICKED_UP',
  'CANCELLED',
] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export const RETURN_STATUSES = [
  'REQUESTED',
  'APPROVED',
  'REJECTED',
  'RECEIVED',
  'INSPECTED',
  'RESTOCKED',
  'WRITTEN_OFF',
] as const;
export type ReturnStatus = (typeof RETURN_STATUSES)[number];

export const RETURN_REASONS = [
  'SIZE_TOO_SMALL',
  'SIZE_TOO_LARGE',
  'NOT_AS_PICTURED',
  'DEFECTIVE',
  'OTHER',
] as const;
export type ReturnReason = (typeof RETURN_REASONS)[number];

export const RETURN_CONDITIONS = ['RESTOCKABLE', 'DAMAGED'] as const;
export type ReturnCondition = (typeof RETURN_CONDITIONS)[number];

/** What staff decided. No money moves through StoreFlow. */
export const REFUND_OUTCOMES = ['REFUNDED', 'NOT_REFUNDED'] as const;
export type RefundOutcome = (typeof REFUND_OUTCOMES)[number];

export const NOTIFICATION_CHANNELS = ['EMAIL', 'SMS'] as const;
export type NotificationChannelType = (typeof NOTIFICATION_CHANNELS)[number];

export const NOTIFICATION_STATUSES = ['PENDING', 'SENT', 'FAILED'] as const;
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];
