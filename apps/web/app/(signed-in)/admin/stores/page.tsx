import type { Store } from '@vestiq/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { getApi, requireRole } from '@/lib/session';

export const metadata: Metadata = { title: 'Stores | Vestiq' };

export default async function StoresPage() {
  await requireRole('ADMIN');
  const { items } = await getApi<{ items: Store[] }>('/stores');
  return (
    <>
      <Link
        href="/admin"
        data-testid="stores-back"
        className="text-muted-foreground text-sm underline-offset-4 hover:underline"
      >
        Back to the dashboard
      </Link>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <h1 data-testid="stores-title" className="text-3xl font-semibold tracking-tight">
          Stores
        </h1>
        <Button asChild>
          <Link href="/admin/stores/new" data-testid="stores-add">
            Add store
          </Link>
        </Button>
      </div>
      {items.length === 0 ? (
        <p data-testid="stores-empty" className="text-muted-foreground mt-3">
          There are no stores yet.
        </p>
      ) : (
        <StoreTable stores={items} />
      )}
    </>
  );
}

function StoreTable({ stores }: { stores: Store[] }) {
  return (
    // On a narrow screen only the table scrolls sideways, not the whole page.
    <div className="mt-8 overflow-x-auto">
      <table data-testid="stores-table" className="w-full text-left text-sm">
        <thead className="text-muted-foreground border-b">
          <tr>
            {['Code', 'Name', 'Address', 'Phone', 'Services'].map((title) => (
              <th key={title} scope="col" className="py-3 pr-6 font-medium">
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {stores.map((store) => (
            <tr
              key={store.id}
              data-testid={`store-row-${store.code}`}
              className="border-b align-top"
            >
              <td className="py-3 pr-6 font-medium whitespace-nowrap">{store.code}</td>
              <td className="min-w-40 py-3 pr-6">
                {store.name}
                {store.type === 'WAREHOUSE' && (
                  <span className="text-muted-foreground block">Warehouse</span>
                )}
              </td>
              <td className="min-w-56 py-3 pr-6">
                {store.address}, {store.pincode}
              </td>
              <td className="py-3 pr-6 whitespace-nowrap">{store.phone ?? 'None'}</td>
              <td className="py-3 pr-6">{describeServices(store)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function describeServices({ canShip, canPickup }: Store): string {
  if (canShip && canPickup) return 'Ships orders, pickup';
  if (canShip) return 'Ships orders';
  return canPickup ? 'Pickup' : 'None';
}
