# Project context

Why this exists, who is on it, what was decided and why. Read this when you need the reasoning, not just the rules. Add a line to the decision log whenever a decision changes.

## The project
- **Official title:** Team-08: Vestiq: Unified System for Multi-Store Inventory, Stock Transfers, Order Management & Fulfillment for Multi-Location Fashion Retailers
- **Type:** college project, Amrita School of Engineering (Amrita Vishwa Vidyapeetham). Must be demo-able and defensible in a viva, and built to production standards (the team wants it "industry ready").
- **Team (3):** Dynamitenite, Mahalingam-S, priyadharsinee275 (GitHub handles). Aakaash is one of the three; ask who is speaking at the start of each session.
- **Deadline, mandated stack, marking rubric:** not yet provided. If the user shares them, record them here and revisit the stack and the DevOps tiers.
- **Vocabulary:** the team spells it "Fulfillment" (US spelling) in stories; the docs use "fulfilment" in places. Either is fine.

## The initial plan (team presentation, "Multi-Store Inventory & Order Fulfillment System")
The team's first plan, summarised: a central system where a company sees stock across all stores and warehouses, warns when stock is low, helps buy more, and tracks every customer order until delivery. Roles: Administrator, Store Manager, Warehouse Staff, Purchasing Officer, Dispatch Coordinator. Six modules: user management and role-based access; store, warehouse and product management; inventory and stock movement; low-stock alerts and purchase orders; order fulfillment; dashboard, reporting and deployment. Six reports: stock by location, low-stock and reorder, purchase orders and goods received, inventory movement and adjustment, order fulfillment and dispatch, deployment health and sync. DevOps and GitOps: Terraform, Ansible, Docker, Kubernetes, Argo CD. The plan's examples used laptops (electronics) and a retailer called ABC Stores; those are teaching examples only.

Later the team wrote a 75-story backlog in six epics (see `docs/STORY_MAP.md`). **The backlog, not the initial plan, is the scope.** Differences from the plan: the backlog has customers (registration, cart, checkout, order history, returns) and has no purchase-order stories and no Purchasing Officer or Dispatch Coordinator roles.

## Decision log
| Date | Decision | Reason |
|---|---|---|
| 2026-12-16 | Focus on **fashion retail** (apparel and footwear, about 5 to 20 stores plus a warehouse); keep the core category-neutral | Size x colour variants make the stock problem real (a store has the shirt but not in M); returns by size give a good flow; one category keeps scope finishable |
| 2026-12-16 | Keep all 75 stories exactly as written; add rules in docs instead of editing stories | Team already created the GitHub plan |
| 2026-12-16 | Modular monolith (NestJS) + PostgreSQL + pg-boss; Next.js frontend | Stock, order and allocation must commit in one transaction |
| 2026-12-16 | Checkout reserves stock in the same transaction; no unreserved orders; 409 if nothing can be reserved | Prevents overselling and orders nobody can fulfil. US-43 (unallocated orders) now only covers orders that lose stock after placement (shortage, store deactivated, adjustment) |
| 2026-12-16 | Fulfilment is per shipment; order status is a roll-up | Makes optional split shipments possible without schema change |
| 2026-12-16 | Safety stock applies to online orders only | Walk-in customers can buy the last unit |
| 2026-12-16 | Walk-in sales modelled as POS pickup orders (no new story) | Keeps stock accurate for in-store sales |
| 2026-12-16 | Stock counts apply a delta (counted - expected at entry) | Sales during a count are not lost |
| 2026-12-16 | DevOps/GitOps stays in scope, built in three tiers; Tier 1 and 2 are must-have | The initial plan presents automated deployment as the differentiator; three people cannot do everything, so tiers protect the core |
| 2026-12-16 | **No payments in v1** (no gateway, no payment records, no payment statuses) | Team decision. Customers pay on delivery or at pickup outside the system; US-69 only records a refund outcome |
| 2026-12-16 | **No purchase orders in v1**; add `suppliers` and `stock_receipts` for US-18 | Not in the backlog; initial plan had them, so mention as future scope |
| 2026-12-16 | Work split into three tracks by domain (25 stories each); Epic 1 stories already in progress stay with current owners | Fewer merge conflicts than round-robin; single owner for stock rules (Dynamitenite) |
| 2026-12-16 | the assistant must never appear as author or co-author on commits or PRs | Team requirement; enforced by local tool settings, the local commit hook and AGENT_RULES.md |
| 2026-12-16 | Dynamitenite builds the app foundation (F-01, F-02, F-03, F-04); priyadharsinee275 takes seed, shipment state table, job runner and DevOps Tier 1 | Dynamitenite is starting first and the foundation is the bottleneck; DevOps and seed can run in parallel. Teammates to confirm |
| 2026-12-16 | Scaffolding: GitHub Template Repos, not Backstage | Meets the brief (it explicitly allows template repos) with far less setup and hosting work for three people |
| 2026-12-16 | Course toolchain made mandatory: Terraform, Ansible, Docker, Kubernetes, Argo CD, plus Backstage or GitHub Template Repos (tiers 1 to 4); only Prometheus/Grafana/HPA stay optional | Course brief requires it |
| 2026-12-16 | Title chosen: "Team-08: StoreFlow: Unified System for ..." (no "omnichannel") | Team preference |
| 2027-01-01 | Add `password_reset_tokens` and `customer_addresses` to the baseline schema | US-03 and US-32 need them and section 5 had no table for either |
| 2027-01-01 | Order numbers come from a `next_order_number` counter on `retailers`, taken as the last step of checkout | Simple and gap-free; taking it late keeps the row lock short |
| 2027-01-01 | Role, type and status columns are text with a CHECK list, not Postgres enums | Removing or renaming a value later is easier |
| 2027-01-01 | Foreign keys between tenant tables include `retailer_id` | The database rejects cross-retailer links even if application code has a bug |
| 2027-01-01 | `products.style_code` is required and unique per retailer | The SKU pattern `SHIRT123-BLU-M` needs a product code and section 5 had none |
| 2027-01-01 | A deferred trigger rejects orders that reach COMMIT without an order number | `order_number` must allow null during checkout, so a plain NOT NULL cannot guard it |
| 2027-01-01 | `order_events` and `audit_log` are append-only, like `stock_movements` | History that can be edited proves nothing |
| 2027-01-01 | The sample stores are in Coimbatore (RS Puram, Gandhipuram, Peelamedu, Saibaba Colony, Singanallur, plus one warehouse), not Bangalore | Team decision. Applies to seed data (F-05), demos and the report |
| 2027-01-01 | App renamed from StoreFlow to Vestiq (official title included). The GitHub repo and folder keep the old name | Team decision |
| 2027-01-02 | The GitHub repo and local folder are now named Vestiq too. Older log entries keep the old name and URLs | Team decision |
| 2027-01-02 | Login and registration take the retailer from the `DEFAULT_RETAILER_ID` setting: one deployment signs in one retailer's users for now | Emails are unique only within a retailer, and nobody has a session yet at login. Choosing the retailer by web address can replace it later |
| 2027-01-02 | Every API route needs a signed-in user unless it is marked `@Public()` | A forgotten decorator then blocks strangers instead of letting them in |
| 2027-01-02 | Phone numbers in a profile are optional Indian mobile numbers, saved like `+919876543210`. Only customers can edit their profile (US-04) | The stores are in Coimbatore, and one saved form makes numbers easy to compare and call |
| 2027-01-02 | Passwords have 8 to 200 characters, with no forced symbols or capitals (US-02) | Length helps more than forced symbols, and the rule is easy to explain |
| 2027-01-02 | Registration says when an email already has an account, and is limited to 30 per address in 15 minutes | Issue #117 asks for a message beside the field. The limit makes checking a long list of emails slow |
| 2027-01-03 | The position of a new store comes from its pincode; an unknown pincode is refused (US-08) | Allocation needs the position, and admins rarely know a latitude or longitude |
| 2027-01-03 | A store has an optional phone and two service options: ships orders, allows pickup (US-08) | Issue #124 asks to confirm the contact details and service options |

## Course toolchain requirement
The course brief (screenshot supplied by the team, 2026-12-16) says: "Application 7-13: Please repeat applications 1-6 with Toolchain: Backstage (or GitHub Template Repos) · Terraform · Ansible · Docker · Kubernetes · Argo CD." So the DevOps toolchain is a **required deliverable**, not a stretch goal. Unclear from the screenshot alone: what applications 1 to 6 are, whether Vestiq is one of them, and how many applications the team must deliver. See open questions.

## Evaluation process
Work is submitted for evaluation as a **pull request link** in a GitHub organization repository (not a plain push to `main`). Developers (including Dynamitenite) were used to `git push`; they now work branch -> push -> pull request. The exact commands are in `AGENT_RULES.md` ("Pull request workflow and evaluation"). Details still to confirm: whether the evaluation repo is the team repo or a separate organization repo, whether PRs must stay open or be merged, and whether the evaluator needs each developer's own PR or one per team.

## Open questions
- Course brief: what are "applications 1 to 6"? Is Vestiq one of them? How many applications must the team deliver, and does each need its own repo or PR?
- Cloud provider for Terraform and the Kubernetes server (student credits on AWS, Azure or GCP?). Not decided; assumption until told otherwise: keep the docs provider-neutral.
- Assumption made 2026-12-16: Vestiq is the application to be built and deployed with the toolchain.
- Evaluation repo: same as the team repo or a separate one in another GitHub organization? Do PRs stay open or get merged? If separate, how do the team's PRs get mirrored there (fork, or a second remote)?
- Deadline, team's mandated tech stack, marking rubric, rules on AI tool use.
- Cloud provider for the demo (credits available: AWS, Azure, GCP?). Only needed from DevOps Tier 2 or 3.
- Whether any real multi-store fashion retailer can be interviewed (2 or 3 store managers would give the report real evidence).
- Whether to add purchase-order stories (initial plan had them; backlog does not).
- Final GitHub reassignment of stories to the three tracks (board may still show the old round-robin).

## Facts about the retailer model (use in seed data, demos, report)
Coimbatore-based fictional retailer: 1 warehouse, 5 stores (RS Puram 641002, Gandhipuram 641012, Peelamedu 641004, Saibaba Colony 641011, Singanallur 641005; the warehouse is in Kurichi, 641021), about 200 products (shirts, t-shirts, jeans, dresses, footwear), 4 to 6 sizes and 2 to 4 colours each (about 2,000 variants). Stock is deliberately uneven so size gaps, transfers, reallocation and low-stock alerts appear naturally in demos.

- 2026-12-17 (superseded on 2026-12-24): Selenium IDE is required for UI testing by the course. It replaces Playwright. Tests live in `tests/selenium/*.side`; UI elements carry `data-testid`.

- 2026-12-24: Playwright is now the UI testing tool, replacing Selenium IDE. Tests live in `tests/e2e/`.

- 2026-12-17: Working style decision: learning mode by default (explain first, developer writes core logic, the assistant writes boilerplate/tests/config, short quiz per story).
