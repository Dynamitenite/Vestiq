import type { StoreInput } from '@vestiq/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { SessionUser } from '../../src/common/auth.js';
import { auditLog, pincodes, stores } from '../../src/db/schema.js';
import { StoresService } from '../../src/modules/stores/stores.service.js';
import { createShop, createTestDatabase } from './test-database.js';

let test: Awaited<ReturnType<typeof createTestDatabase>>;
let service: StoresService;
let admin: SessionUser;

beforeAll(async () => {
  test = await createTestDatabase();
  service = new StoresService(test.db);
  await test.db
    .insert(pincodes)
    .values({ pincode: '641012', lat: 11.02, lng: 76.97, city: 'Coimbatore', state: 'Tamil Nadu' });
});

// A new retailer for each test. It already has one store, with the code RSP.
beforeEach(async () => {
  admin = await createAdmin();
});

afterAll(async () => {
  await test?.close();
});

async function createAdmin(): Promise<SessionUser> {
  const { customerId, retailerId } = await createShop(test.db);
  const person = { email: 'asha@example.com', name: 'Asha', phone: null };
  return { ...person, id: customerId, retailerId, role: 'ADMIN', storeIds: [] };
}

const gandhipuram: StoreInput = {
  code: 'GDP',
  name: 'Gandhipuram',
  type: 'STORE',
  address: '5 Cross Cut Road',
  pincode: '641012',
  phone: '+919876543210',
  canShip: true,
  canPickup: false,
};

const codesOf = async (user: SessionUser) => (await service.list(user)).map(({ code }) => code);
const auditOf = (user: SessionUser) =>
  test.db.select().from(auditLog).where(eq(auditLog.retailerId, user.retailerId));

describe('StoresService.create', () => {
  it('saves an active store, and the list shows it', async () => {
    const created = await service.create(admin, gandhipuram);
    expect(created).toEqual({ ...gandhipuram, id: expect.any(String), isActive: true });
    expect(await service.list(admin)).toContainEqual(created);
  });

  it('copies the position from the pincode', async () => {
    const { id } = await service.create(admin, gandhipuram);
    const [row] = await test.db.select().from(stores).where(eq(stores.id, id));
    expect(row).toMatchObject({ lat: 11.02, lng: 76.97, retailerId: admin.retailerId });
  });

  it('writes who created it to the audit log', async () => {
    const { id } = await service.create(admin, gandhipuram);
    expect(await auditOf(admin)).toMatchObject([
      {
        actorUserId: admin.id,
        action: 'store.created',
        entity: 'stores',
        entityId: id,
        before: null,
        after: gandhipuram,
      },
    ]);
  });

  it('refuses a code that exists, and saves nothing', async () => {
    await expect(service.create(admin, { ...gandhipuram, code: 'RSP' })).rejects.toMatchObject({
      code: 'CONFLICT',
      details: { fields: { code: 'A store with this code already exists' } },
    });
    expect(await codesOf(admin)).toEqual(['RSP']);
    expect(await auditOf(admin)).toEqual([]);
  });

  it('refuses an unknown pincode, and saves nothing', async () => {
    const unknown = { ...gandhipuram, pincode: '999999' };
    await expect(service.create(admin, unknown)).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      details: { fields: { pincode: 'This pincode is not in our list. Check the number' } },
    });
    expect(await codesOf(admin)).toEqual(['RSP']);
  });

  it('makes one store when the same code is sent 10 times at once', async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () => service.create(admin, gandhipuram)),
    );
    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
    for (const result of results) {
      if (result.status === 'rejected') expect(result.reason).toMatchObject({ code: 'CONFLICT' });
    }
    expect(await codesOf(admin)).toEqual(['GDP', 'RSP']);
    expect(await auditOf(admin)).toHaveLength(1);
  });

  it('allows a code that another retailer uses, and keeps the lists apart', async () => {
    const other = await createAdmin();
    await service.create(other, gandhipuram);
    expect(await codesOf(admin)).toEqual(['RSP']);
    await service.create(admin, gandhipuram);
    expect(await codesOf(admin)).toEqual(['GDP', 'RSP']);
  });
});
