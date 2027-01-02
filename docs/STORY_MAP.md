# Story map: US-01 to US-75

Source of truth for who owns what. Owners are the target division agreed on 2026-12-16 (25 stories each). GitHub assignees may still show the old round-robin until someone updates the board; if GitHub and this file disagree, ask the team which is current, then fix the other.

Issue numbers were read from the GitHub Project board on 2026-12-16; verify before scripting against them. The issues are in the repo `Amrita-Uni/Amrita_Agile`, not in the code repo, so a pull request links one with `Closes Amrita-Uni/Amrita_Agile#NNN`.

**Stages:** 1 = one delivery order end to end (26 stories), 2 = pickup, transfers, exceptions, returns (29), 3 = polish (20). See `ARCHITECTURE.md` section 13. **Rule N** refers to `ARCHITECTURE.md` section 6.

## Tracks

| Track | Owner (GitHub) | Scope |
|---|---|---|
| I | Dynamitenite | Inventory and Allocation: stock ledger, transfers, allocation, cancel, restock, inventory reports. Also US-01, 04, 07, 10 |
| II | Mahalingam-S | Catalog, Cart and Orders: catalog, cart, checkout, order views, order and sales reports. Also US-03, 06, 09 |
| III | priyadharsinee275 | Fulfillment, Returns and Notifications: shipment flow, notifications, returns, fulfillment reports. Also US-02, 05, 08 |

## All stories

| US | Title | Owner | Module | Stage | Issue | Notes |
|---|---|---|---|---|---|---|
| US-01 | User Login | Dynamitenite | iam | 1 | #116 | Session cookie auth (argon2id). Owns the auth skeleton (F-03) that US-02/03/05/06 build on. |
| US-02 | Customer Registration | priyadharsinee275 | iam | 1 | #117 | Customer role only; uses the F-03 skeleton. |
| US-03 | Reset Forgotten Password | Mahalingam-S | iam | 3 | #118 | Reset token stored hashed, single use, expiry. Email via notification adapter. |
| US-04 | Manage My Profile | Dynamitenite | iam | 3 | #120 | Customers change their own name and phone. Email is the sign-in name and cannot be changed. |
| US-05 | Invite Staff Members | priyadharsinee275 | iam | 2 | #157 | Invitation token hashed with expiry; role + store ids stored on the invitation. |
| US-06 | Manage User Roles | Mahalingam-S | iam | 1 | #122 | Roles: ADMIN, STORE_MANAGER, STORE_STAFF, CUSTOMER. Writes audit_log. |
| US-07 | Assign Staff to Stores | Dynamitenite | stores | 1 | #123 | user_store_assignments; store-scoped roles only act on assigned stores. |
| US-08 | Add a Store Location | priyadharsinee275 | stores | 1 | #124 | Code unique per retailer, in capitals. Position comes from the pincode. Writes audit_log. Also seeds the demo stores (part of F-05). |
| US-09 | Update Store Details | Mahalingam-S | stores | 3 | #125 |  |
| US-10 | Deactivate or Reactivate a Store | Dynamitenite | stores | 3 | #126 | Rule 5: open shipments at the store are released and reallocated. |
| US-11 | Add a Product to the Catalog | Mahalingam-S | catalog | 1 | #127 | Fashion: brand, gender, season, material, size scale, MRP. |
| US-12 | Update Product Details and Price | Mahalingam-S | catalog | 3 | #128 |  |
| US-13 | Manage Product Categories | Mahalingam-S | catalog | 3 | #129 |  |
| US-14 | Manage Product Variants | Mahalingam-S | catalog | 1 | #130 | Fashion: size x colour matrix generates variants and SKUs; sort sizes by size_rank. |
| US-15 | Search and Filter Products | Mahalingam-S | catalog | 2 | #131 |  |
| US-16 | View Product Details | Mahalingam-S | catalog | 1 | #158 |  |
| US-17 | Record Opening Stock for a Store | Dynamitenite | inventory | 1 | #133 | Ledger row type OPENING via InventoryService. |
| US-18 | Receive Stock from a Supplier | Dynamitenite | inventory | 2 | #134 | Uses suppliers + stock_receipts. Ledger RECEIPT. Emits stock.received -> retry unallocated. |
| US-19 | Adjust Stock with a Reason | Dynamitenite | inventory | 2 | #135 | Reason required. If on_hand would drop below reserved: release newest reservations and reallocate (Rule 5). |
| US-20 | View Stock Availability by Store | Dynamitenite | inventory | 1 | #136 | Size x store grid per colour. ATP = on_hand - reserved - safety_stock. |
| US-21 | Configure Low-Stock Thresholds | Dynamitenite | inventory | 3 | #137 | Per variant+store low_stock_threshold and safety_stock. |
| US-22 | View and Clear Low-Stock Alerts | Dynamitenite | inventory | 3 | #138 | Alerts created by the low-stock.evaluate job. |
| US-23 | Request an Inter-Store Transfer | Dynamitenite | inventory | 2 | #139 | Rule 6: reserves at the source store. |
| US-24 | Dispatch a Stock Transfer | Dynamitenite | inventory | 2 | #140 | Rule 6: TRANSFER_OUT (on_hand and reserved both decrease). Idempotent. |
| US-25 | Receive an Inter-Store Transfer | Dynamitenite | inventory | 2 | #141 | Rule 6: TRANSFER_IN for quantity actually received; difference recorded. Emits transfer.received. |
| US-26 | Import Store Inventory from CSV | Dynamitenite | inventory | 3 | #142 | Size/row limits, per-row error report, idempotent. |
| US-27 | Reconcile Physical Stock Counts | Dynamitenite | inventory | 3 | #143 | Rule 7: apply counted - expected_at_entry as a delta. |
| US-28 | Add a Product to the Shopping Cart | Mahalingam-S | cart | 1 | #144 | Carts never reserve stock. |
| US-29 | Update or Remove Cart Items | Mahalingam-S | cart | 1 | #145 |  |
| US-30 | Review Order Summary Before Checkout | Mahalingam-S | orders | 1 | #146 | POST /checkout/preview: recompute prices and ATP, no reservation. |
| US-31 | Choose Delivery or Store Pickup | Mahalingam-S | orders | 2 | #147 | Pickup orders fix the fulfilling store to the chosen store. |
| US-32 | Add or Select a Delivery Address | Mahalingam-S | orders | 1 | #148 |  |
| US-33 | Place a Customer Order | Mahalingam-S | orders | 1 | #149 | RULE 1: one transaction (order + choose store + reserve). Idempotency-Key required. 409 INSUFFICIENT_STOCK if nothing reserved. No payments in v1. Also exposes POST /pos/orders (Rule 8). |
| US-34 | View Order Confirmation | Mahalingam-S | orders | 1 | #150 | Order confirmation page; no payment step. |
| US-35 | View My Order History | Mahalingam-S | orders | 3 | #151 |  |
| US-36 | Restore My Saved Cart | Mahalingam-S | cart | 3 | #152 |  |
| US-37 | Cancel an Eligible Order | Dynamitenite | orders | 2 | #153 | Rule 5: RELEASE reservations; only before dispatch. |
| US-38 | Update Order Delivery Details Before Dispatch | Mahalingam-S | orders | 3 | #154 | Only before dispatch; delivery address snapshot update; may change store ranking -> reallocate if needed. |
| US-39 | Reorder Items from a Previous Order | Mahalingam-S | orders | 3 | #155 |  |
| US-40 | Find Eligible Fulfillment Stores | Dynamitenite | allocation | 1 | #156 | Pure function + query: eligible stores (active, can_ship, ATP covers lines). |
| US-41 | Allocate an Order Automatically | Dynamitenite | allocation | 1 | #224 | rankStores (pure, unit tested): whole order first, then nearest pincode, then highest remaining ATP, then store code. |
| US-42 | Reserve Stock for an Allocated Order | Dynamitenite | allocation | 1 | #227 | InventoryService.reserve: one conditional UPDATE with RETURNING (Rule 2). Savepoint per candidate store (Rule 1). Together with US-40/41 exposed as allocateAndReserve(tx, order). |
| US-43 | Review Unallocated Orders | Dynamitenite | allocation | 2 | #250 | Lists shipments with store_id NULL (status UNALLOCATED). Only arises after losing stock post-placement. |
| US-44 | Retry Allocation After Replenishment | Dynamitenite | allocation | 2 | #251 | Job reallocate-shipment; triggered by stock.received, transfer.received, return.restocked; oldest first. |
| US-45 | Reassign an Order to Another Store | Dynamitenite | allocation | 2 | #252 | Rule 5: release at old store and reserve at new in one transaction. |
| US-46 | View the Store Fulfillment Queue | priyadharsinee275 | fulfilment | 1 | #352 | Shipment queue per store; shipment is the unit of work. |
| US-47 | Claim a Fulfillment Order | priyadharsinee275 | fulfilment | 2 | #353 | claimed_by; only one claimer; idempotent. |
| US-48 | Generate a Picking List | priyadharsinee275 | fulfilment | 1 | #354 |  |
| US-49 | Confirm Picked Items | priyadharsinee275 | fulfilment | 1 | #355 | picked_quantity per shipment line. |
| US-50 | Report a Picking Shortage | priyadharsinee275 | fulfilment | 2 | #356 | Rule 5: shortage is an ADJUSTMENT, release, reallocate or UNALLOCATED. |
| US-51 | Pack and Verify an Order | priyadharsinee275 | fulfilment | 1 | #357 |  |
| US-52 | Prepare an Order for Courier Handover | priyadharsinee275 | fulfilment | 3 | #358 | Simulated courier adapter; tracking number from CourierGateway. |
| US-53 | Confirm Order Dispatch | priyadharsinee275 | fulfilment | 1 | #359 | SALE ledger row: on_hand and reserved both decrease. Idempotent. |
| US-54 | Mark an Order Ready for Pickup | priyadharsinee275 | fulfilment | 2 | #360 |  |
| US-55 | Confirm Customer Pickup | priyadharsinee275 | fulfilment | 2 | #361 | SALE for pickup orders; also used by POS sale (Rule 8). |
| US-56 | Record Delivery Completion or Failure | priyadharsinee275 | fulfilment | 2 | #362 | Failure -> DELIVERY_FAILED; parcel back at store -> RTO_RESTOCK. |
| US-57 | View My Order Status Timeline | Mahalingam-S | orders | 1 | #363 |  |
| US-58 | View Courier Tracking Details | Mahalingam-S | fulfilment | 3 | #367 | Simulated tracking data from the courier adapter. |
| US-59 | Send an Order Confirmation Notification | priyadharsinee275 | notifications | 2 | #368 | pg-boss job notify.order-confirmed enqueued in the order transaction. |
| US-60 | Send Dispatch and Delivery Notifications | priyadharsinee275 | notifications | 2 | #370 |  |
| US-61 | Send a Ready-for-Pickup Notification | priyadharsinee275 | notifications | 2 | #371 |  |
| US-62 | Notify Customers About Delivery Exceptions | priyadharsinee275 | notifications | 3 | #373 |  |
| US-63 | Request a Return | priyadharsinee275 | returns | 2 | #374 | Return reasons include SIZE_TOO_SMALL, SIZE_TOO_LARGE, NOT_AS_PICTURED, DEFECTIVE. |
| US-64 | Approve or Reject a Return Request | priyadharsinee275 | returns | 2 | #376 |  |
| US-65 | Record Receipt of Returned Items | priyadharsinee275 | returns | 2 | #377 |  |
| US-66 | Inspect Returned Items | priyadharsinee275 | returns | 2 | #378 |  |
| US-67 | Restock Approved Returned Items | Dynamitenite | returns | 2 | #379 | Ledger RETURN_RESTOCK; emits return.restocked. Only RESTOCKABLE condition. |
| US-68 | Track My Return Request | Mahalingam-S | returns | 3 | #380 |  |
| US-69 | Record the Refund Outcome of a Return | priyadharsinee275 | returns | 2 | #381 | Records the outcome only; no money moves through Vestiq. |
| US-70 | View Store Inventory Summary | Dynamitenite | reports | 2 | #382 |  |
| US-71 | View Sales by Store and Date | Mahalingam-S | reports | 3 | #383 |  |
| US-72 | Monitor Fulfillment Performance | priyadharsinee275 | reports | 2 | #384 |  |
| US-73 | View Inventory Audit History | Dynamitenite | reports | 1 | #385 | Reads the append-only stock_movements ledger. |
| US-74 | View Order Activity History | Mahalingam-S | reports | 2 | #386 | Reads order_events. |
| US-75 | Export a Filtered Report to CSV | priyadharsinee275 | reports | 3 | #387 | Streams CSV; respects store scoping. |

**Dynamitenite (25):** US-01, US-04, US-07, US-10, US-17, US-18, US-19, US-20, US-21, US-22, US-23, US-24, US-25, US-26, US-27, US-37, US-40, US-41, US-42, US-43, US-44, US-45, US-67, US-70, US-73

- Stage 1 (8): US-01, US-07, US-17, US-20, US-40, US-41, US-42, US-73
- Stage 2 (11): US-18, US-19, US-23, US-24, US-25, US-37, US-43, US-44, US-45, US-67, US-70
- Stage 3 (6): US-04, US-10, US-21, US-22, US-26, US-27

**Mahalingam-S (25):** US-03, US-06, US-09, US-11, US-12, US-13, US-14, US-15, US-16, US-28, US-29, US-30, US-31, US-32, US-33, US-34, US-35, US-36, US-38, US-39, US-57, US-58, US-68, US-71, US-74

- Stage 1 (11): US-06, US-11, US-14, US-16, US-28, US-29, US-30, US-32, US-33, US-34, US-57
- Stage 2 (3): US-15, US-31, US-74
- Stage 3 (11): US-03, US-09, US-12, US-13, US-35, US-36, US-38, US-39, US-58, US-68, US-71

**priyadharsinee275 (25):** US-02, US-05, US-08, US-46, US-47, US-48, US-49, US-50, US-51, US-52, US-53, US-54, US-55, US-56, US-59, US-60, US-61, US-62, US-63, US-64, US-65, US-66, US-69, US-72, US-75

- Stage 1 (7): US-02, US-08, US-46, US-48, US-49, US-51, US-53
- Stage 2 (15): US-05, US-47, US-50, US-54, US-55, US-56, US-59, US-60, US-61, US-63, US-64, US-65, US-66, US-69, US-72
- Stage 3 (3): US-52, US-62, US-75

## Foundation backlog (not in the 75 stories; create GitHub issues)

| ID | Work | Suggested owner | Needed before |
|---|---|---|---|
| F-01 | Monorepo (pnpm), TypeScript config, lint, Vitest, Docker Compose, `.env` validation | Dynamitenite | everything |
| F-02 | Drizzle baseline schema and migrations for all tables in `ARCHITECTURE.md` section 5 (reviewed by all three before migrations are merged) | Dynamitenite | Stage 1 stories |
| F-03 | Auth skeleton: users, sessions, argon2id, session cookie, role guard, permission map, tenant context | Dynamitenite (with US-01) | US-02, 03, 05, 06 |
| F-04 | Shared helpers: transaction + retry helper, idempotency helper, error shape, request id logging, repository helper that adds `retailer_id` | Dynamitenite | US-33, 42 |
| F-05 | Seed script. Done in US-01 and US-08: 1 retailer, 4 users, 1 warehouse, 5 Coimbatore stores, 15 pincodes. Left: ~200 fashion products, ~2,000 variants, uneven stock, the full pincode list, staff assigned to stores | priyadharsinee275 | demo, tests |
| F-06 | `InventoryService` core: reserve, release, commitSale, receive, adjust, transferOut, transferIn, restock + ledger + CHECK constraints + trigger | Dynamitenite | US-17..27, 33, 42, 49, 53, 55, 67 |
| F-07 | `allocateAndReserve(tx, order)` contract (US-40, 41, 42) | Dynamitenite | US-33 |
| F-08 | `placeOrder` (US-33) and `POST /pos/orders` walk-in sale (Rule 8) | Mahalingam-S | Stage 1 demo |
| F-09 | Shipment state transition table and order status roll-up | priyadharsinee275 | US-46..56 |
| F-10 | Job runner: pg-boss worker, enqueue-in-transaction helper, dead-letter handling | priyadharsinee275 | US-22, 59..62, 44 |
| F-11 | Concurrency and invariant test suite (tests 1 to 10 in `ARCHITECTURE.md` section 12) | Dynamitenite and Mahalingam-S | Stage 1 exit |
| F-12 | DevOps tiers 1 to 4 (`ARCHITECTURE.md` section 14), all required by the course toolchain; split into issues per tier and per tool | priyadharsinee275 first, then shared | Tier 1 by end of Stage 1 |

## Hand-off contracts between tracks

- **Dynamitenite -> Mahalingam-S:** `allocateAndReserve(tx, order) -> { shipments[] } | InsufficientStock`. Mahalingam-S codes against a fake until it lands. Merge order: F-06, then US-40, 41, 42 (as F-07), then US-33.
- **Dynamitenite -> everyone:** only `InventoryService` writes `stock_levels` and `stock_movements`. Others call its methods (`commitSale` at dispatch/pickup, `restock` for returns).
- **Dynamitenite -> everyone:** F-01, F-02, F-04 first (about two to three days), then F-03 with US-01. **priyadharsinee275** then provides seed data (F-05), the shipment state table (F-09) and the job runner (F-10) before the fulfilment stories start, and starts DevOps Tier 1 (F-12).
- **Mahalingam-S -> priyadharsinee275:** order and order_line shape (including snapshots) agreed before US-46 and US-48.
