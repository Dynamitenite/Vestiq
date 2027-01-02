# Team-08: Vestiq: Unified System for Multi-Store Inventory, Stock Transfers, Order Management & Fulfillment for Multi-Location Fashion Retailers

Architecture document.

Multi-store inventory, order management and fulfilment for multi-location fashion retailers (apparel and footwear, roughly 5 to 20 stores plus a warehouse). The core (locations, ledger, reservations, allocation) is category-neutral; fashion shapes the catalog, screens, returns and seed data.
Team-08. Backlog: US-01 to US-75 across 6 epics (see GitHub Projects).

Read order for a new session: `README.md` -> `AGENT_RULES.md` -> this file -> `docs/STORY_MAP.md` -> `docs/PROGRESS.md`. Background and decision history: `docs/PROJECT_CONTEXT.md`. Technology details: `docs/TECH_STACK.md`.

This document is the source of truth for design decisions. If code and this document disagree, fix one of them in the same pull request.

---

## 1. Goals and non-goals

**Goals**
- Never oversell: stock can never be promised twice.
- Never take an order you cannot reserve stock for at the moment of checkout.
- Every stock change is traceable (who, when, why) and the stock figures can be rebuilt from the ledger.
- Retry-safe: a repeated request never creates duplicate orders or double stock changes.
- Multi-tenant ready: one deployment can serve several retailers with isolated data.
- Demo-able and testable: seeded data, automated tests, one-command local setup.

**Non-goals (v1)**
- Payments of any kind (no payment gateway, no payment records). Orders are placed and fulfilled without taking payment; the customer pays on delivery or at pickup, outside the system.
- Real courier and SMS/email integrations (simulated adapters behind interfaces).
- Tax/GST engine, invoices, multi-currency, bin locations inside a store.
- Native mobile apps (responsive web only).

---

## 2. System overview

```
 Browser
   |  HTTPS, same origin
   v
 Web (Next.js) --- rewrites /api/* ---> API (NestJS, modular monolith) ---> Postgres
                                          |                                  ^
                                          | jobs enqueued inside the         |
                                          | business transaction (pg-boss)   |
                                          v                                  |
                                        Worker (same codebase, own process) -+
                                          |-- notification adapter (console/email stub)
                                          |-- courier adapter (simulated)
                                          |-- schedulers: reallocation, ledger check
```

**Decision: modular monolith.** One deployable API, one worker, one database, strict module boundaries. Reservation, allocation and order placement must commit in one transaction, which is only practical with one database. Modules talk through exported services and jobs, never each other's tables, so they can be split later.

**Decision: same origin.** The browser only talks to the Next.js host; Next.js rewrites `/api/*` to the API. Session cookies then stay first-party (`SameSite=Lax`) even when web and API are deployed as separate services on different hosts.

---

## 3. Tech stack

| Concern | Choice | Why |
|---|---|---|
| Language | TypeScript everywhere, pnpm workspaces | One language, shared types |
| Frontend | Next.js (App Router), Tailwind, shadcn/ui, TanStack Query | Fast to build forms and tables |
| API | NestJS + Fastify adapter | Modules, guards, DI, testability |
| Database | PostgreSQL 16 | Transactions, row locks, CHECK constraints, savepoints |
| ORM / migrations | Drizzle ORM + drizzle-kit | Typed queries, raw SQL where concurrency matters |
| Background jobs | pg-boss | Queue lives in Postgres, so jobs can be enqueued in the same transaction. No Redis |
| Validation | Zod in `packages/shared` | One schema for API validation and frontend forms |
| Auth | httpOnly session cookie, sessions table, argon2id | Simple, revocable, safe |
| Search | Postgres full-text + `pg_trgm` | Good enough for thousands of SKUs |
| Tests | Vitest, Supertest + Testcontainers, Playwright UI tests | Real Postgres in tests; no mocks for stock logic |
| CI | GitHub Actions | Lint, typecheck, test, build and push images, bump the deploy tag |
| Containers | Docker (multi-stage, non-root images), GitHub Container Registry | Same image from laptop to production |
| Infrastructure | Terraform | Servers, network, firewall and DNS as code |
| Server setup | Ansible | Repeatable VM configuration and k3s install |
| Orchestration | Kubernetes (k3s) | Self-healing, rolling updates, scaling |
| GitOps | Argo CD + Kustomize | The live cluster always matches what is in Git |
| Database on cluster | CloudNativePG operator | Postgres on Kubernetes with scheduled backups |
| Ingress / TLS | Traefik (bundled with k3s) + cert-manager | HTTPS with automatic certificates |
| Secrets | Sealed Secrets | Encrypted secrets that are safe to commit |
| Monitoring | Prometheus + Grafana, Sentry, pino logs with request id | Metrics, dashboards, alerts, errors |
| Local dev | Docker Compose (optional `kind` cluster to test manifests) | One command to run |

---

## 4. Repository layout

```
Vestiq/
  apps/
    api/
      src/
        main.ts            API bootstrap
        worker.ts          pg-boss worker bootstrap
        common/            guards, errors, idempotency, tenant context, tx + retry helper
        db/                schema, migrations, seed
        modules/
          iam/             users, sessions, roles, invitations, staff-store assignment  (Epic 1)
          stores/          store locations                                             (Epic 1)
          catalog/         products, variants, categories, search                      (Epic 2)
          inventory/       stock levels, ledger, adjustments, transfers, low stock,
                           CSV import, stock counts                                    (Epic 2)
          cart/            carts                                                       (Epic 3)
          orders/          checkout, order lifecycle, cancellation, POS sale  (Epic 3)
          allocation/      eligibility, ranking, reservation, reallocation             (Epic 4)
          fulfilment/      shipment queue, picking, packing, dispatch, pickup          (Epic 4)
          returns/         return requests, inspection, restock, refund                (Epic 5)
          notifications/   templates, job handlers, adapters                           (Epic 5)
          reports/         summaries, audit views, CSV export                          (Epic 6)
    web/
  packages/
    shared/                Zod schemas, enums, API types
  infra/
    terraform/            VM, network, firewall, static IP, DNS, backup bucket, remote state
    ansible/              playbooks: base hardening, k3s install, Argo CD bootstrap
  deploy/
    base/                 Kustomize manifests: web, api, worker, migrate job, ingress, Postgres cluster
    overlays/
      staging/
      production/
    argocd/               app-of-apps: platform components + Vestiq
  docs/
    PROJECT_CONTEXT.md     why the project exists, team, decisions and scope history
    TECH_STACK.md          every technology, version policy, and why
    STORY_MAP.md           US-01..US-75 -> owner, module, stage, issue number, notes
    PROGRESS.md            living status log; update at the end of every story
    PROMPTS.md             ready-to-paste prompts for the assistant
    adr/
    runbook.md
  docker-compose.yml
  README.md
  ARCHITECTURE.md
  AGENT_RULES.md
```

`apps/api` and `apps/web` each have a multi-stage `Dockerfile`. The worker uses the API image with a different start command.

**Module rules**
1. A module owns its tables. Other modules call its exported service, never query its tables.
2. Only `InventoryService` writes `stock_levels` and `stock_movements`.
3. Controllers are thin: validate, authorise, call a service, return a DTO.
4. Business rules (ranking, transitions, totals, permission checks) are pure functions with unit tests.

---

## 5. Data model

All tenant tables have `id` (uuid v7), `retailer_id`, `created_at`, `updated_at` (history tables `stock_movements`, `order_events` and `audit_log` have no `updated_at`, because their rows never change). Money is integer minor units (paise). Timestamps are `timestamptz` (UTC); reports convert to the retailer's timezone. Role, type and status columns are `text` with a CHECK list built from `packages/shared/src/enums.ts`, not Postgres enums.

**Links between tenant tables use composite foreign keys** on `(retailer_id, <other>_id)`, pointing at a unique `(retailer_id, id)` on the parent. The database itself then rejects a row that points at another retailer's row. Use the `tenantKey` and `tenantFk` helpers in `apps/api/src/db/schema/columns.ts` for every new table.

### Identity and stores
- `retailers` – name, timezone (default `Asia/Kolkata`), `allow_split_shipments` (default false), `next_order_number` (default 1; see Rule 1 for when to take it)
- `users` – email (unique per retailer, stored in lower case), password_hash, name, phone (optional; an Indian mobile number, always saved like `+919876543210`), role, is_active
- `sessions` – user_id, token_hash, expires_at, revoked_at
- `password_reset_tokens` – user_id, token_hash, expires_at, used_at (US-03; single use)
- `invitations` – email, role, store_ids, token_hash, expires_at, accepted_at
- `user_store_assignments` – user_id, store_id
- `stores` – name, code, type (`STORE` | `WAREHOUSE`), address, pincode, phone (optional), lat, lng, is_active, can_ship, can_pickup. `code` is unique per retailer and always in capitals; a CHECK enforces that. `lat` and `lng` are copied from `pincodes` when the store is added
- `pincodes` (global reference, no retailer_id) – pincode, lat, lng, city, state. `pnpm db:seed` adds 15 Coimbatore pincodes with approximate positions; F-05 loads the rest from a public Indian pincode dataset.

### Catalog
- `categories` – name, parent_id (e.g. Men > Shirts > Casual)
- `size_scales` – name (e.g. `APPAREL_ALPHA`, `WAIST_INCH`, `FOOTWEAR_UK`), ordered sizes (`XS, S, M, L, XL, XXL`)
- `products` – style_code (required, unique per retailer; first part of each SKU), name, brand, gender (`MEN` | `WOMEN` | `UNISEX` | `BOYS` | `GIRLS`), season/collection, material, care notes, category_id, size_scale_id, mrp_minor, is_active, search vector
- `variants` – product_id, sku (unique per retailer), size, size_rank, colour, colour_hex, price_minor (selling price, `<= mrp_minor`), barcode, is_active
- `variant_images` – product_id, colour, url, sort (images belong to a colour, not to each size)

### Inventory
- `stock_levels` – variant_id, store_id, `on_hand`, `reserved`, `safety_stock`, `low_stock_threshold`
  - Unique (variant_id, store_id)
  - `CHECK (on_hand >= 0 AND reserved >= 0 AND reserved <= on_hand)`
  - Online available-to-promise (ATP) = `on_hand - reserved - safety_stock`
  - In-store / transfer available = `on_hand - reserved`
- `stock_movements` (append-only ledger) – variant_id, store_id, type, `on_hand_delta`, `reserved_delta`, `on_hand_after`, `reserved_after`, reason, reference_type, reference_id, actor_user_id, created_at
  - Types: `OPENING`, `RECEIPT`, `ADJUSTMENT`, `RESERVE`, `RELEASE`, `SALE`, `TRANSFER_OUT`, `TRANSFER_IN`, `RETURN_RESTOCK`, `RTO_RESTOCK`, `COUNT_CORRECTION`
  - Reference types: `ORDER`, `SHIPMENT`, `RETURN`, `STOCK_RECEIPT`, `STOCK_TRANSFER`, `STOCK_COUNT`. `reference_id` can point at any of these tables, so it has no foreign key.
  - `ADJUSTMENT` rows must have a reason.
  - A trigger rejects UPDATE, DELETE and TRUNCATE. The same trigger protects `order_events` and `audit_log`. To reset a development database, recreate it; these tables cannot be emptied.
  - Invariant: for every (variant, store), `on_hand = SUM(on_hand_delta)` and `reserved = SUM(reserved_delta)`.
- `suppliers` – name, contact, is_active (simple master list; there are no purchase orders in v1)
- `stock_receipts`, `stock_receipt_lines` – store_id, supplier_id, reference (supplier invoice / delivery note no.), received_by, received_at, variant_id, quantity (US-18). Each line produces a `RECEIPT` ledger row.
- `stock_transfers`, `stock_transfer_lines` – from_store, to_store, status, quantities requested / dispatched / received
- `stock_counts`, `stock_count_lines` – store_id, status (`OPEN` | `APPROVED` | `CANCELLED`), created_by, approved_by, approved_at, variant_id, counted_qty, `expected_qty_at_entry`, entered_at
- `low_stock_alerts` – variant_id, store_id, status (`OPEN` | `CLEARED`), cleared_at; at most one open alert per variant and store

### Orders
- `carts`, `cart_items` – customer_id (one cart per customer), variant_id, quantity. **Carts never reserve stock.**
- `customer_addresses` – customer_id, recipient_name, phone, line1, line2, city, state, pincode (US-32). Orders copy the address, so later edits do not change old orders.
- `orders` – order_number (from `retailers.next_order_number`, unique per retailer; null only inside the checkout transaction), customer_id (nullable for walk-in), channel (`WEB` | `POS`), fulfilment_type (`DELIVERY` | `PICKUP`), status, delivery_address (jsonb snapshot), delivery_pincode, pickup_store_id, total_minor, `idempotency_key`, `request_hash`
  - Unique (retailer_id, idempotency_key)
  - A deferred constraint trigger runs at COMMIT and rejects an order that still has no `order_number`. It must re-read the row from `orders`: `NEW` holds the values from when the statement ran, so for the checkout INSERT it is always null.
  - CHECKs: `WEB` orders have a customer; `POS` orders are `PICKUP`; `DELIVERY` has an address and no pickup store, `PICKUP` has a pickup store and no address
- `order_lines` – order_id, variant_id, sku, name, size, colour, quantity, unit_price_minor (all snapshots)
- `order_events` – order_id, shipment_id (nullable), event, from_status, to_status, actor, note

### Fulfilment (shipment is the unit of work)
- `shipments` – order_id, store_id (**nullable while unallocated**), status, allocated_by (user_id; null = automatic), claimed_by, courier_name, tracking_number, packed_at, dispatched_at, delivered_at, failure_reason
- `shipment_lines` – shipment_id, order_line_id, variant_id, quantity, picked_quantity

An order has one shipment unless the retailer allows splits. The order status is a roll-up of its shipments (section 7), so split shipments need no special cases.

### Returns
- `returns` – order_id, status, reason, requested_by, receiving_store_id
- `return_lines` – return_id, order_line_id, quantity, condition (`RESTOCKABLE` | `DAMAGED`), restocked_at
- `refunds` – return_id (one per return), outcome (`REFUNDED` | `NOT_REFUNDED`), amount_minor (0 when not refunded), note, recorded_by (US-69 only records what staff decided, e.g. refunded in store or by cash; no money moves through Vestiq)

### Checks the code must make
The database cannot check these, because each one compares rows in different tables. The story that writes the row makes the check, inside the same transaction, and has a test for it.

| Check | Where |
|---|---|
| The quantity returned for an order line, added up across all its returns except `REJECTED` ones, is never more than the quantity bought. Lock the order line first (`SELECT ... FOR UPDATE`), so two requests at the same time cannot both pass. | US-63 |
| Every return line's order line belongs to the return's order. | US-63 |
| Every shipment line's order line belongs to the shipment's order. | Allocation (F-07) and any story that creates or changes shipment lines |
| A refund is never more than the returned items cost: the sum of returned quantity x `order_lines.unit_price_minor`. | US-69 |

### Platform
- `idempotency_keys` – key, scope, request_hash, response, expires_at; unique (retailer_id, scope, key) (for stock-moving endpoints other than order creation)
- `audit_log` – actor, action, entity, entity_id, before, after (roles, prices, new stores, store status, settings). Store only the changed fields, never password or token hashes.
- `notifications` – recipient (email or phone), channel (`EMAIL` | `SMS`), template, dedupe_key, status (`PENDING` | `SENT` | `FAILED`), sent_at. Unique (retailer_id, channel, dedupe_key), so a job that runs twice cannot create the same message twice. The message text is not stored, because it can contain a reset or invitation link.
- pg-boss creates its own `pgboss` schema for jobs.

### Fashion specifics
- **Variant matrix (US-14):** the admin picks sizes from the product's size scale and a list of colours; the system generates one variant per size × colour with a SKU pattern like `SHIRT123-BLU-M`, where `SHIRT123` is the product's `style_code`. Individual combinations can be switched off.
- **Size order:** always sort by `size_rank`, never alphabetically (otherwise `L` comes before `M`).
- **Stock grid (US-20):** stock is shown as a size × store grid for each colour, the way store staff think about it. This one query and screen is the core of the demo.
- **Pricing:** MRP and selling price are both stored; the discount shown to customers is derived, never stored.
- **Returns (US-63 to US-67):** reasons include `SIZE_TOO_SMALL`, `SIZE_TOO_LARGE`, `NOT_AS_PICTURED`, `DEFECTIVE`, `OTHER`. A size exchange is handled as a return plus a new order for the other size, with no new story needed; the size reasons feed the fulfilment and sales reports.
- **Seed data:** about 200 products across shirts, t-shirts, jeans, dresses and footwear, each with 4 to 6 sizes and 2 to 4 colours (roughly 2,000 variants), spread unevenly over 1 warehouse and 5 stores in Coimbatore (RS Puram, Gandhipuram, Peelamedu, Saibaba Colony, Singanallur) so that size gaps, transfers and reallocation show up naturally in the demo.

---

## 6. System rules (the correctness core)

Each rule has a test in section 12.

### Rule 1: Checkout places, allocates and reserves in one transaction (US-33, US-41, US-42)

```
BEGIN
  INSERT order ... ON CONFLICT (retailer_id, idempotency_key) DO NOTHING
    -> if it already exists: compare request_hash; same -> return original response, different -> 422
  rank candidate stores (section 8), using an unlocked ATP read
  for each candidate (top 5 max):
    SAVEPOINT try_store
    reserve every line at this store (Rule 2), lines sorted by variant_id
    all succeeded -> RELEASE SAVEPOINT, stop
    any failed    -> ROLLBACK TO SAVEPOINT, next candidate
  no store can take it (and splits not allowed / not possible)
    -> ROLLBACK, respond 409 INSUFFICIENT_STOCK with the lines that are short
  insert shipment(s), order_events
  status = CONFIRMED; enqueue jobs in this transaction
  take the order number and set it on the order (last step before COMMIT)
COMMIT
```

- **Take the order number as late as possible.** `UPDATE retailers SET next_order_number = next_order_number + 1 ... RETURNING` locks the retailer's row until COMMIT, so every other checkout of that retailer waits from that point. The order is therefore inserted with `order_number` null and gets its number as the last step, after stock is reserved. A rolled-back checkout also rolls back the counter, so numbers have no gaps.

- The customer is never charged for an order that has no reservation. Checkout fails cleanly instead.
- The ATP read only ranks stores. The conditional UPDATE is the only thing that decides.
- The transaction is wrapped in a retry helper (`withTransaction`): on deadlock (`40P01`) or serialization failure (`40001`) it starts again after a short random wait, at most 3 attempts in total. If all 3 fail, the API returns 503 `SERVICE_BUSY`.
- The savepoint loop must rethrow an error if `isRetryable(error)` is true. Otherwise a deadlock would look like a store without stock.

### Rule 2: Reservation is one conditional UPDATE

```sql
UPDATE stock_levels
SET reserved = reserved + :qty, updated_at = now()
WHERE variant_id = :v AND store_id = :s
  AND on_hand - reserved - :safety >= :qty
RETURNING on_hand, reserved;
-- no row returned -> cannot reserve here
```

`:safety` is `safety_stock` for `WEB` orders and `0` for `POS` sales and transfers (safety stock protects shelf stock from online orders, not from customers standing in the store). A `RESERVE` ledger row is written in the same transaction. The CHECK constraints are the last line of defence.

### Rule 3: Every stock change writes a ledger row
`InventoryService` exposes intent-level methods (`reserve`, `release`, `commitSale`, `receive`, `adjust`, `transferOut`, `transferIn`, `restock`) and each writes `stock_levels` and `stock_movements` together. A nightly job and a test check the ledger invariant from section 5. The runbook explains how to rebuild `stock_levels` from the ledger.

### Rule 4: Idempotency
- `POST /orders` and `POST /pos/orders` require `Idempotency-Key`. Same key and same body returns the original response; same key with a different body returns 422.
- Receive, adjust, transfer dispatch/receive, restock and refund use the `idempotency_keys` table through the `idempotent` helper. A key belongs to one user and can be used again after 24 hours. If the work fails, the key is rolled back too, so the caller can try again.
- Job handlers check current state before acting, so a job that runs twice does nothing the second time.

### Rule 5: Every reservation has an exit
| Event | Stock effect |
|---|---|
| Customer cancels before dispatch (US-37) | `RELEASE` |
| Reassign to another store (US-45) | `RELEASE` at old store, `RESERVE` at new, one transaction |
| Picking shortage (US-50) | Count the short quantity as an `ADJUSTMENT` (stock was wrong), `RELEASE` the shipment, reallocate it; if no store can take it, shipment becomes `UNALLOCATED` (US-43) |
| Store deactivated (US-10) | Open shipments at that store are released and reallocated |
| Adjustment would push `on_hand` below `reserved` | Same transaction releases the newest reservations at that store and sends those shipments to reallocation |
| Dispatch (US-53) or pickup (US-55) | `SALE`: `on_hand - q`, `reserved - q` |
| Delivery failed, parcel back at store | `RTO_RESTOCK`: `on_hand + q` at the store that receives it |

### Rule 6: Transfers reserve at the source
Requesting a transfer (US-23) reserves at the source store so it cannot be sold meanwhile. Dispatch (US-24) is `TRANSFER_OUT` (`on_hand - q`, `reserved - q`). Receive (US-25) is `TRANSFER_IN` at the destination for the quantity actually received; any difference is recorded on the transfer as lost in transit. Received stock triggers a retry of unallocated shipments (US-44).

### Rule 7: Stock counts apply deltas, not absolute values (US-27)
Each count line stores `expected_qty_at_entry` (system `on_hand` when the line was counted). On approval the correction is `counted - expected_at_entry`, applied to the current `on_hand`. Sales that happen during the count are therefore not double counted.

### Rule 8: Walk-in sales use the same engine (no extra story)
Staff create an order with `channel = POS`, `fulfilment_type = PICKUP`, the store fixed to their own, customer optional. It reserves without safety stock and is immediately completed with a `SALE`. Implemented as `POST /pos/orders` over US-33 and US-55.

### Rule 9: Tenant isolation
`retailer_id` always comes from the session. The one exception is a request that has no session yet, such as login (US-01) and registration (US-02): there it comes from the `DEFAULT_RETAILER_ID` setting, so one deployment signs in the users of one retailer for now. It never comes from the request. A repository helper (`tenantDb`) adds it to every query, composite foreign keys (section 5) stop rows of different retailers from being linked, and an integration test checks that one retailer cannot read or write another's data. Postgres Row Level Security is a Stage 3 hardening step; if added, the app connects as a non-owner role and tables use `FORCE ROW LEVEL SECURITY`.

---

## 7. State machines

Transitions live in one transition table per entity. Invalid transitions throw `INVALID_TRANSITION`. Every transition writes an `order_events` row.

**Shipment**
```
UNALLOCATED -> RESERVED                      (allocation / retry / reassign)
RESERVED -> UNALLOCATED                      (shortage, store deactivated, adjustment)
RESERVED -> PICKING -> PACKED
PACKED -> DISPATCHED -> DELIVERED
DISPATCHED -> DELIVERY_FAILED -> DISPATCHED  (re-attempt)
DELIVERY_FAILED -> RETURNED_TO_STORE         (RTO_RESTOCK)
PACKED -> READY_FOR_PICKUP -> PICKED_UP
UNALLOCATED | RESERVED | PICKING | PACKED | READY_FOR_PICKUP -> CANCELLED
```

**Order** (derived from shipments, stored for fast queries, recomputed on every shipment change)
```
CONFIRMED -> IN_FULFILMENT   (any shipment past RESERVED)
          -> NEEDS_ATTENTION (any shipment UNALLOCATED or DELIVERY_FAILED)
          -> COMPLETED       (all shipments DELIVERED or PICKED_UP)
          -> CANCELLED       (all shipments CANCELLED)
```
The customer timeline (US-57) reads `order_events`, which already includes shipment events.

**Transfer:** `REQUESTED -> DISPATCHED -> RECEIVED`, or `REQUESTED -> CANCELLED`.

**Return:** `REQUESTED -> APPROVED | REJECTED`; `APPROVED -> RECEIVED -> INSPECTED -> RESTOCKED | WRITTEN_OFF`; refund outcome recorded after inspection (US-69).

---

## 8. Allocation engine (Epic 4)

`rankStores(order, candidates, settings) -> Store[]` is a pure function, unit tested without a database.

**Eligible (US-40):** active; `can_ship` for delivery or the chosen store for pickup; ATP covers every line.

**Ranking for delivery orders:**
1. Stores that can fulfil the whole order.
2. Shortest distance from the delivery pincode (haversine on lat/lng from `pincodes`; if a pincode is unknown, same city first).
3. Tie-break: highest remaining ATP after this order (spreads load), then store code (deterministic, so tests are stable).

**Pickup orders:** only the chosen store; no fallback.

**Splits:** off by default (`retailers.allow_split_shipments`). When on, a greedy pass covers lines with the fewest stores. The shipment model already supports it, so turning it on needs no schema change.

**Reallocation (US-44, US-45, Rule 5):** one job, `reallocate-shipment`, uses the same ranking and excludes the store that just failed. Triggered by shortage, store deactivation, adjustment, and by `stock.received`, `transfer.received` and `return.restocked` jobs, which retry the oldest unallocated shipments first.

---

## 9. Jobs and notifications

Side effects that need not be atomic with the business change run as pg-boss jobs. Jobs are enqueued **inside the business transaction** using the transaction's connection (pg-boss `send` with a custom `db` executor), so a job exists if and only if the change committed. If the installed pg-boss version cannot share the connection, fall back to an `outbox_events` table written in the transaction and relayed by the worker.

| Job | Triggered by |
|---|---|
| `notify.order-confirmed`, `notify.dispatched`, `notify.delivered`, `notify.ready-for-pickup`, `notify.delivery-exception` | US-59 to US-62 |
| `reallocate-shipment`, `retry-unallocated` | Section 8 |
| `low-stock.evaluate` | Any movement that lowers on_hand or raises reserved (US-22) |
| `ledger.verify` (nightly) | Rule 3 |
| `courier.create-shipment` (simulated tracking number) | US-52, US-58 |

**Never put a raw reset or invitation link, or its token, in job data.** pg-boss saves job data in the database, so that would break the rule of storing only token hashes (section 11). The job carries only an id; the handler creates the token, saves its hash and sends the link. A retry creates a new token and replaces the old hash.

Handlers are idempotent, retry with backoff, and land in a dead-letter queue after 5 failures, which is logged and sent to Sentry. Adapters (`NotificationChannel`, `CourierGateway`) are interfaces with simulated implementations chosen by config.

---

## 10. API design

REST over JSON under `/api/v1`. One error shape:
`{ "error": { "code": "INSUFFICIENT_STOCK", "message": "...", "details": {...}, "requestId": "..." } }`.
The codes and their HTTP statuses are in `packages/shared/src/errors.ts`; services throw `AppError` with one of them. `requestId` is also in the `x-request-id` response header and on every log line of the request.
Pagination `?page=&pageSize=` returning `{ items, total }`. `GET /stores` has the same shape but no pages, because a retailer has about 20 stores at most. OpenAPI served at `/api/docs`.

| Module | Representative endpoints | Stories |
|---|---|---|
| iam | `POST /auth/login`, `POST /auth/logout`, `POST /auth/register`, `POST /auth/password/forgot`, `POST /auth/password/reset`, `GET/PATCH /me`, `POST /invitations`, `POST /invitations/:token/accept`, `PATCH /users/:id/role`, `PUT /users/:id/stores` | US-01 to US-07 |
| stores | `GET/POST /stores`, `PATCH /stores/:id`, `POST /stores/:id/deactivate`, `POST /stores/:id/reactivate` | US-08 to US-10 |
| catalog | `GET/POST /products`, `GET/PATCH /products/:id`, `GET/POST/PATCH /categories`, `POST/PATCH /products/:id/variants` | US-11 to US-16 |
| inventory | `GET /stock`, `POST /stock/opening`, `POST /stock/receipts`, `POST /stock/adjustments`, `PUT /stock/settings`, `GET /stock/alerts`, `POST /stock/alerts/:id/clear`, `POST /transfers`, `POST /transfers/:id/dispatch`, `POST /transfers/:id/receive`, `POST /stock/imports`, `POST /stock-counts`, `POST /stock-counts/:id/approve` | US-17 to US-27 |
| cart | `GET /cart`, `POST /cart/items`, `PATCH/DELETE /cart/items/:id` | US-28, 29, 36 |
| orders | `POST /checkout/preview`, `POST /orders`, `GET /orders`, `GET /orders/:id`, `POST /orders/:id/cancel`, `PATCH /orders/:id/delivery`, `POST /orders/:id/reorder`, `POST /pos/orders` | US-30 to US-39 |
| allocation | `GET /shipments?status=UNALLOCATED`, `POST /shipments/:id/allocate`, `POST /shipments/:id/reassign` | US-40 to US-45 |
| fulfilment | `GET /fulfilment/queue`, `POST /shipments/:id/claim`, `GET /shipments/:id/pick-list`, `POST /shipments/:id/pick`, `POST /shipments/:id/shortage`, `POST /shipments/:id/pack`, `POST /shipments/:id/handover`, `POST /shipments/:id/dispatch`, `POST /shipments/:id/ready-for-pickup`, `POST /shipments/:id/picked-up`, `POST /shipments/:id/delivery-result` | US-46 to US-56 |
| returns | `POST /returns`, `GET /returns`, `PATCH /returns/:id/decision`, `POST /returns/:id/receive`, `POST /returns/:id/inspect`, `POST /returns/:id/restock`, `POST /returns/:id/refund` | US-63 to US-69 |
| reports | `GET /reports/inventory`, `/reports/sales`, `/reports/fulfilment`, `/reports/audit/stock`, `/reports/audit/orders`; any report with `?format=csv` | US-70 to US-75 |

`POST /checkout/preview` (US-30) recomputes prices and checks ATP without reserving, so the summary the customer sees matches what checkout will attempt.

---

## 11. Security

**Roles:** `ADMIN`, `STORE_MANAGER`, `STORE_STAFF`, `CUSTOMER`. One permission map file; controllers declare permissions with a decorator; store-scoped roles are limited to their assigned stores.

| Action | Admin | Manager | Staff | Customer |
|---|---|---|---|---|
| Stores, roles, invitations, retailer settings | yes | no | no | no |
| Catalog and prices | yes | no | no | no |
| Adjust stock, approve counts | yes | own stores | no | no |
| Receive stock, enter counts | yes | own stores | own stores | no |
| Request / approve transfers | yes | own stores | request only | no |
| Reassign shipments, decide returns | yes | own stores | no | no |
| Pick, pack, dispatch, pickup, POS sale | yes | own stores | own stores | no |
| Place / cancel / track own orders and returns | n/a | n/a | n/a | yes |
| Edit own name and phone | no | no | no | yes |
| Reports and audit | all | own stores | no | no |

**How a request is checked** (`apps/api/src/modules/iam/`), in this order:
1. `OriginGuard`: a change sent from another website (`Origin` is not `WEB_ORIGIN`) gets 403.
2. `AuthGuard`: every route needs a signed-in user, unless it is marked `@Public()`. The user, role, retailer and stores are read from the database on each request, so a new role or a disabled account works at once.
3. `@RequirePermission('stock.adjust')`: the role must have the permission. The map is `packages/shared/src/permissions.ts`; change it together with the table above. Without this decorator, **any** signed-in user may call the route, customers included.
4. `assertStoreAccess(user, storeId)`: call it in the code of every route that works on one store.

**Sessions and login:** a session lasts 7 days. The cookie `vestiq_session` holds a random token; the database holds only its HMAC (key `SESSION_SECRET`, so changing that signs everyone out). A wrong password, an unknown email and a disabled account get the same answer after the same work. After 10 failed logins for one email from one address, or 100 from one address, login answers 429 for up to 15 minutes. The count is in memory, so each API process has its own.

**Registration (US-02):** anyone can create an account, and it is always a `CUSTOMER`; a role in the request is ignored. A password has 8 to 200 characters, with no forced symbols or capitals. The unique rule on `(retailer_id, email)` decides if an email is free, not a query before the insert, so two requests at once make one account. Unlike login, registration does say that an email already has an account, because the customer needs to know. To make checking many emails slow, one address can send 30 registrations in 15 minutes, successful ones included; after that the answer is 429.

**Password reset (US-03):** `POST /auth/password/forgot` always answers 204, and does the work after the answer, so neither the answer nor its timing shows if an account exists. An active account gets a link with a random token; the database holds only its HMAC. A link works once, for 30 minutes, and only the newest one works. One conditional UPDATE checks the link and marks it as used, so two requests cannot both use it. In the same transaction the new password is saved, if the account is still active, and every session of the user ends. An expired, used, replaced or unknown link and a disabled account get the same 400. In 15 minutes, one address can ask for 5 links for one email and 30 in total, and try 30 resets; after that the answer is 429. There is no email service yet: `ConsoleChannel` prints the link in the API terminal. With `NODE_ENV=production` it prints only a warning, because anyone who can read the logs could use the link, so resets there need a real `NotificationChannel` first. The work runs in the API process, so a restart at that moment loses it and the user has to ask again; F-10 can move it to a job (see section 9).

**Adding a store (US-08):** admins only (`settings.manage`). The unique rule on `(retailer_id, code)` decides if a code is free, not a query before the insert, so two requests at once make one store; the second gets 409 beside the field. The admin types only the pincode, and the API copies its position, which allocation needs (section 8). A pincode that is not in `pincodes` gets 400. The store and its `audit_log` row are saved in one transaction.

The API believes the visitor's address (`X-Forwarded-For`) only from private networks, so the API must be reachable only through the web app, and the ingress must replace that header.

**Controls:** argon2id; session, password reset and invitation tokens stored only as hashes; sessions revocable; rate limits on login, registration, password reset and checkout; same-origin cookies plus an Origin check on mutating requests; Zod on every input; parameterised queries only; CSV import limited by size and row count with a per-row error report; secrets only in environment variables; no PII in logs; Dependabot and `pnpm audit` in CI.

---

## 12. Testing strategy

| Level | What | Tooling |
|---|---|---|
| Unit | Ranking, transition tables, totals, permission map | Vitest |
| Integration | Each module against real Postgres | Supertest + Testcontainers |
| Concurrency | The system rules below | Vitest, parallel requests against real DB |
| UI end-to-end | Delivery order to delivered; pickup; return | Playwright (`tests/e2e/*.spec.ts`) |

**Required tests (these back the "industry ready" claim):**
1. 50 parallel checkouts for a variant with ATP 10 at one store: exactly 10 orders created, 40 get `INSUFFICIENT_STOCK`, `reserved = 10`.
2. Same `Idempotency-Key` sent 20 times in parallel: one order. Same key with a different body: 422.
3. Cancel before dispatch releases the reservation.
4. Picking shortage moves the shipment to another store, or to `UNALLOCATED` if none can take it.
5. Adjustment below reserved releases and reallocates the newest shipment.
6. Transfer request reserves at source; two parallel transfers cannot over-commit.
7. POS sale ignores safety stock; web checkout respects it.
8. Stock count correction is a delta, not an overwrite, when a sale happens mid-count.
9. Ledger invariant holds for every (variant, store) after the whole suite.
10. Retailer A cannot read or modify retailer B's data.

---

## 13. Delivery plan

Stage 1 is built together as one thin vertical slice, then work is split by module.

**Stage 0: Foundation (1 to 2 days)**
Monorepo, Docker Compose, Drizzle migrations, config validation, logging, error shape, transaction + retry helper, idempotency helper, session auth skeleton, Next.js rewrite to API, Dockerfiles, CI (lint, typecheck, test, build images), seed script (1 retailer, 1 warehouse, 5 stores, ~200 products with size/colour variants, pincodes), `/health`.

**DevOps track (runs in parallel, 1 person)**
Terraform and Ansible for one VM with k3s; Argo CD app-of-apps; platform components; staging deploying automatically from `main` by the end of Stage 1; production promotion, monitoring dashboards and alerts by the end of Stage 2; rebuild-from-scratch and backup-restore rehearsals in Stage 3.

**Stage 1: One delivery order end to end (26 stories)**
US-01, 02, 06 to 08, 11, 14, 16, 17, 20, 28 to 30, 32 to 34, 40 to 42, 46, 48, 49, 51, 53, 57, 73. Include Rules 1 to 5 and tests 1 to 3 and 9.

**Stage 2: Pickup, transfers, exceptions, returns (29 stories)**
US-05, 15, 18, 19, 23 to 25, 31, 37, 43 to 45, 47, 50, 54 to 56, 59 to 61, 63 to 67, 69, 70, 72, 74. Adds Rules 6 and 8, the POS endpoint, notifications, tests 4 to 7 and 10.

**Stage 3: Polish (20 stories)**
US-03, 04, 09, 10, 12, 13, 21, 22, 26, 27, 35, 36, 38, 39, 52, 58, 62, 68, 71, 75. Adds Rule 7, test 8, optional RLS and split shipments.

**Ownership and per-story detail:** see `docs/STORY_MAP.md`. Foundation work that is not one of the 75 stories (repo, shared helpers, CI, Docker, seed, DevOps tiers, auth skeleton, `InventoryService`, `allocateAndReserve`, `placeOrder`, POS endpoint) is listed there as F-01 to F-12 and needs its own GitHub issues.

**Definition of done:** acceptance criteria met, migration included, tests green in CI, permission check, ledger/audit/order event written where relevant, endpoint in OpenAPI.

---

## 14. Deployment and operations (DevOps and GitOps)

The deployment pipeline is part of the project scope (the team's initial plan presents repeatable, automated, version-controlled deployment as a differentiator). Everything that defines the running system lives in Git, and nobody runs `kubectl apply` by hand.

**Build it in tiers. Do not start a tier until the previous one works on staging.**

| Tier | Scope | Must / stretch |
|---|---|---|
| 1 | Dockerfiles, Docker Compose for local, GitHub Actions CI (lint, typecheck, tests, build, push image), automatic deploy of `main` to one staging server, `/health` and `/ready`, Sentry, a database backup | Must |
| 2 | k3s on one VM, Kustomize manifests in `deploy/`, Argo CD syncing from Git, CloudNativePG, Sealed Secrets, Traefik + cert-manager (TLS), migration PreSync job | Must (this is the GitOps story) |
| 3 | Terraform for the VM/network/firewall/DNS, Ansible for server setup and k3s install, rebuild-from-scratch rehearsal | Must (required by the course toolchain) |
| 4 | Developer scaffolding with **GitHub Template Repos** (decided 2026-12-16): starter repos marked "Template repository" so a new service or environment is created with "Use this template". Planned templates: `vestiq-web-template` (Next.js, Dockerfile, CI workflow, Kubernetes manifests), `vestiq-api-template` (NestJS, Dockerfile, tests, CI workflow, Kubernetes manifests), `vestiq-infra-template` (Terraform and Ansible skeleton, Argo CD app). Each template has a README saying how to use it | Must (required by the course toolchain) |
| 5 | Prometheus + Grafana dashboards and alerts, HorizontalPodAutoscaler | Stretch |

**Course requirement:** the toolchain the course expects is Backstage (or GitHub Template Repos; the team chose GitHub Template Repos), Terraform, Ansible, Docker, Kubernetes and Argo CD. Tiers 1 to 4 therefore cover required tools; only tier 5 is optional.

The sections below describe the target for tiers 1 to 4 (tier 5 additions are marked stretch).

```
 Push / pull request
   -> GitHub Actions: lint, typecheck, tests (real Postgres), build
   -> Docker images for web and api pushed to GHCR, tagged with the commit SHA
   -> CI commits the new tag to deploy/overlays/staging
   -> Argo CD sees the Git change and syncs the staging namespace
   -> Production = a pull request that bumps the tag in deploy/overlays/production (manual approval)

 Terraform -> creates the VM, network, firewall, static IP, DNS record and backup bucket
 Ansible   -> hardens the VM, installs k3s, installs Argo CD and registers the root app
 Argo CD   -> installs everything else from Git (app-of-apps):
                platform: Traefik ingress, cert-manager, Sealed Secrets, CloudNativePG, kube-prometheus-stack
                app:      web, api, worker, migration job, Postgres cluster
```

**Kubernetes workloads (one namespace per environment)**

| Workload | Kind | Notes |
|---|---|---|
| web | Deployment, 2 replicas | Only public service, via Ingress with TLS; proxies `/api` to api |
| api | Deployment, 2 replicas | ClusterIP only; readiness `/ready`, liveness `/health`, metrics `/metrics` |
| worker | Deployment, 1 replica | Same image as api, different command |
| migrate | Job, Argo CD PreSync hook | Runs migrations before new pods start; a failure stops the rollout |
| postgres | CloudNativePG `Cluster` | 1 instance in staging, 2 in production; scheduled backups to the bucket |

Every container has resource requests and limits, runs as non-root, and has a PodDisruptionBudget where it has more than one replica. A HorizontalPodAutoscaler on the api is a stretch goal.

- **Infrastructure size:** one k3s node with 4 to 8 GB RAM on whichever cloud gives the team student credits. Staging and production can share it as separate namespaces for the college demo. Terraform state is stored remotely with locking.
- **Rebuild from scratch:** `terraform apply`, then the Ansible playbook, then Argo CD restores everything from Git. Rehearse this once; it is the strongest DevOps demo.
- **Secrets:** Sealed Secrets. Only encrypted secrets are committed; they are decrypted inside the cluster. No plaintext secrets in Git or CI logs.
- **Config:** validated with Zod at startup; missing config stops the process.
- **Migrations:** forward-only, never edited after merge, run by the PreSync job.
- **Backups:** daily CloudNativePG backups to object storage; one restore rehearsed and written up.
- **Deployment health & sync report:** Argo CD shows sync and health per app; Grafana dashboards show pods, API latency, error rate and queue depth; an admin page in Vestiq shows the running version, commit SHA and `/ready` status.
- **Alerts (Grafana):** pod restart loops, API 5xx rate, dead-letter jobs, ledger mismatch, backup failure.
- **Rollback:** revert the tag commit; Argo CD syncs back to the previous version.
- **Runbook:** retry dead-letter jobs, re-run allocation, rebuild `stock_levels` from the ledger, roll back, rotate secrets, restore a backup.

---

## 15. Architecture decision records (`docs/adr/`)

1. Modular monolith over microservices.
2. Postgres as the only datastore; pg-boss jobs enqueued in the business transaction.
3. Conditional UPDATE for reservation, savepoint per candidate store, retry on deadlock.
4. Reject checkout when stock cannot be reserved, instead of accepting unallocated orders.
5. Shipment as the unit of fulfilment; order status as a roll-up.
6. Append-only ledger storing both on-hand and reserved deltas.
7. Same-origin deployment with session cookies over JWT.
8. Safety stock applies to online orders only.
9. Walk-in sales modelled as POS pickup orders.
10. Kubernetes (k3s) with Argo CD GitOps instead of a hosting platform.
11. Terraform for infrastructure, Ansible for server configuration.
12. Postgres inside the cluster with CloudNativePG; Sealed Secrets for secrets.

---

## 16. Future scope (for the report)

Online payments and refunds through a payment gateway, and real courier gateways, Shopify and marketplace connectors, GST invoicing, barcode scanning on mobile, offline store app, demand-based replenishment, expiry and serial-number modules for other retail types, bin locations, RLS by default, read replicas and a separate reporting store at scale.


## UI testing with Playwright

Playwright is the UI testing tool (decided 2026-12-24; replaces the 2026-12-17 Selenium IDE decision). API and stock logic are still tested with Vitest, Supertest and Testcontainers.

- Tests are TypeScript files in `tests/e2e/`, one file per flow or story (for example `us-31-checkout.spec.ts`). Commit them with the story's PR.
- Tests run against `http://localhost:3000` (set as `baseURL` in `playwright.config.ts`). `playwright codegen` can record a first draft; add assertions before committing.
- Every interactive element in `apps/web` gets a stable `data-testid` attribute (kebab-case, for example `checkout-submit`, `cart-line-qty-input`). Tests locate with `page.getByTestId(...)`, never by position.
- `pnpm db:seed` must produce a deterministic dataset (known logins, SKUs and stock levels) so tests behave the same on every run. Document the seed users in `docs/TESTING.md`.
- `pnpm test:ui` runs `playwright test` against a running stack from `docker compose up`, locally and in CI. Keep this job separate from the fast unit test job.
- Each story with UI gets at least one happy-path test; the 3 required flows (delivery order to delivered, pickup, return) are mandatory.
