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
