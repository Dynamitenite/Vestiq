import type { UserRole } from './enums.js';

/** Who may do what: the table in ARCHITECTURE.md section 11. Change both together. */
const ROLES_BY_PERMISSION = {
  'settings.manage': ['ADMIN'], // stores, roles, invitations, retailer settings
  'catalog.manage': ['ADMIN'], // products and prices
  'stock.adjust': ['ADMIN', 'STORE_MANAGER'], // also approves stock counts
  'stock.receive': ['ADMIN', 'STORE_MANAGER', 'STORE_STAFF'], // also enters stock counts
  'transfer.request': ['ADMIN', 'STORE_MANAGER', 'STORE_STAFF'],
  'transfer.approve': ['ADMIN', 'STORE_MANAGER'],
  'shipment.reassign': ['ADMIN', 'STORE_MANAGER'],
  'shipment.fulfil': ['ADMIN', 'STORE_MANAGER', 'STORE_STAFF'], // pick, pack, dispatch, pickup
  'pos.sell': ['ADMIN', 'STORE_MANAGER', 'STORE_STAFF'],
  'return.decide': ['ADMIN', 'STORE_MANAGER'],
  'report.view': ['ADMIN', 'STORE_MANAGER'], // also audit history
  'order.own': ['CUSTOMER'], // place, cancel and track their own orders and returns
  'profile.edit': ['CUSTOMER'], // their own name and phone number
} as const satisfies Record<string, readonly UserRole[]>;

export type Permission = keyof typeof ROLES_BY_PERMISSION;

/** For managers and staff this is only half the check: `canAccessStore` is the other half. */
export function hasPermission(role: UserRole, permission: Permission): boolean {
  const roles: readonly UserRole[] = ROLES_BY_PERMISSION[permission];
  return roles.includes(role);
}

/** Admins reach every store, managers and staff only the stores they are assigned to. */
export function canAccessStore(
  user: { role: UserRole; storeIds: readonly string[] },
  storeId: string,
): boolean {
  if (user.role === 'ADMIN') return true;
  if (user.role === 'CUSTOMER') return false;
  return user.storeIds.includes(storeId);
}
