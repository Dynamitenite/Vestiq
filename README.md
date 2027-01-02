# Vestiq

**Team-08: Vestiq: Unified System for Multi-Store Inventory, Stock Transfers, Order Management & Fulfillment for Multi-Location Fashion Retailers**

One system where a fashion retailer sees stock for every store and warehouse, moves stock between locations, takes customer orders, routes each order to the best location without ever overselling, and tracks it through picking, packing, dispatch or pickup, delivery and returns.

Built as a college project (three developers) to industry standard: concurrency-safe stock, an auditable ledger, idempotent APIs, tests against a real database, and an automated, version-controlled deployment (Docker, Kubernetes, Argo CD).

## Start here (new teammate, new machine, or new AI session)
| Read | For |
|---|---|
| `AGENT_RULES.md` | Rules the assistant follows automatically, incl. git rules |
| `ARCHITECTURE.md` | The design: modules, data model, system rules, state machines, API, security, tests, delivery plan, DevOps |
| `docs/STORY_MAP.md` | US-01 to US-75: owner, module, stage, issue number, notes; foundation tasks F-01 to F-12; hand-off contracts |
| `docs/PROGRESS.md` | What is done, in progress, blocked; update after every story |
| `docs/PROJECT_CONTEXT.md` | Why the project exists, scope decisions and their history |
| `docs/TECH_STACK.md` | Every technology and why |
| `docs/PROMPTS.md` | Ready-to-paste prompts for the assistant |

## How work is submitted
Every change goes through a pull request (branch -> push -> PR); never push to `main`. The PR link is what gets evaluated. Commands and rules: `AGENT_RULES.md`, section "Pull request workflow and evaluation".

A plain `git push` to `main` creates no pull request, so there is nothing to submit. For each user story:
```bash
git checkout main && git pull
git checkout -b us-17-stock-adjustment        # one branch per story
git add . && git commit -m "US-17: add stock adjustment endpoint"
git push -u origin us-17-stock-adjustment
gh pr create --title "US-17: Stock adjustment" --body "Closes #<issue number>"   # last line printed is the PR link to submit
```
Show the link again later with `gh pr view --web`, or list all with `gh pr list`. If you cannot push to the evaluation repo, fork it (`gh repo fork ORG/REPO --clone`) and run `gh pr create --repo ORG/REPO --base main`.

## Setup
Needs Node 26, pnpm 12 and Docker.
```bash
git clone <repo-url> && cd Vestiq
# local setup (not committed): install the commit-msg hook into .git/hooks/
cp .env.example .env                     # then set SESSION_SECRET
pnpm install
docker compose up -d                     # Postgres; wait until `docker compose ps` shows healthy
pnpm db:migrate && pnpm db:seed          # tables, demo users and stores (docs/TESTING.md)
pnpm dev                                 # web, api, worker
```
- Web: http://localhost:3000
- API liveness: http://localhost:4000/health
- API docs: http://localhost:3000/api/docs
- API version through the web app: http://localhost:3000/api/v1/version

All settings live in the single root `.env`; real environment variables override it.
Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:ui` (see `docs/TESTING.md`).

## Team
| Developer | Track |
|---|---|
| Dynamitenite | I: Inventory and Allocation |
| Mahalingam-S | II: Catalog, Cart and Orders |
| priyadharsinee275 | III: Fulfillment, Returns and Notifications |

## Scope in one paragraph
Six epics, 75 user stories: user and store management; product and inventory management (variants, stock by store, low-stock alerts, transfers, CSV import, stock counts); cart and orders; automatic allocation and fulfillment (pick, pack, dispatch, pickup); tracking, notifications and returns; reports and audit. **Not in v1:** payments, purchase orders, real courier/SMS integrations, GST, mobile apps.

## Picking up in a new the assistant chat or the assistant session
Open the assistant in the repo root and paste prompt 1 ("Resume work in the assistant") from `docs/PROMPTS.md`; for a chat assistant use prompt 1b. the assistant reads the files above, checks git history and `docs/PROGRESS.md`, and continues. If you are using the chat assistant instead, attach `AGENT_RULES.md`, `ARCHITECTURE.md`, `docs/PROJECT_CONTEXT.md` and `docs/STORY_MAP.md`.
