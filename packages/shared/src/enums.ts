// Allowed values for role, type and status columns. The database CHECKs are built from these lists.

export const USER_ROLES = ['ADMIN', 'STORE_MANAGER', 'STORE_STAFF', 'CUSTOMER'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const STORE_TYPES = ['STORE', 'WAREHOUSE'] as const;
export type StoreType = (typeof STORE_TYPES)[number];

export const PRODUCT_GENDERS = ['MEN', 'WOMEN', 'UNISEX', 'BOYS', 'GIRLS'] as const;
export type ProductGender = (typeof PRODUCT_GENDERS)[number];
