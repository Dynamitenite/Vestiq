import { describe, expect, it } from 'vitest';
import { USER_ROLES } from './enums.js';
import { canAccessStore, hasPermission, type Permission } from './permissions.js';

// Written out again from ARCHITECTURE.md section 11, so a wrong edit to the map fails here.
const expected: Record<Permission, string> = {
  'settings.manage': 'ADMIN',
  'catalog.manage': 'ADMIN',
  'stock.adjust': 'ADMIN STORE_MANAGER',
  'stock.receive': 'ADMIN STORE_MANAGER STORE_STAFF',
  'transfer.request': 'ADMIN STORE_MANAGER STORE_STAFF',
  'transfer.approve': 'ADMIN STORE_MANAGER',
  'shipment.reassign': 'ADMIN STORE_MANAGER',
  'shipment.fulfil': 'ADMIN STORE_MANAGER STORE_STAFF',
  'pos.sell': 'ADMIN STORE_MANAGER STORE_STAFF',
  'return.decide': 'ADMIN STORE_MANAGER',
  'report.view': 'ADMIN STORE_MANAGER',
  'order.own': 'CUSTOMER',
  'profile.edit': 'CUSTOMER',
};

describe('hasPermission', () => {
  it.each(Object.entries(expected))('%s is allowed for %s only', (permission, roles) => {
    const allowed = USER_ROLES.filter((role) => hasPermission(role, permission as Permission));
    expect(allowed.join(' ')).toBe(roles);
  });
});

describe('canAccessStore', () => {
  it('lets an admin into every store', () => {
    expect(canAccessStore({ role: 'ADMIN', storeIds: [] }, 'store-1')).toBe(true);
  });

  it.each(['STORE_MANAGER', 'STORE_STAFF'] as const)('limits %s to assigned stores', (role) => {
    const user = { role, storeIds: ['store-1'] };
    expect(canAccessStore(user, 'store-1')).toBe(true);
    expect(canAccessStore(user, 'store-2')).toBe(false);
  });

  it('never lets a customer in, even with a store assigned by mistake', () => {
    expect(canAccessStore({ role: 'CUSTOMER', storeIds: ['store-1'] }, 'store-1')).toBe(false);
  });
});
