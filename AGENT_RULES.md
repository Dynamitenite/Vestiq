# AGENT_RULES.md

Team-08: StoreFlow: Unified System for Multi-Store Inventory, Stock Transfers, Order Management & Fulfillment for Multi-Location Fashion Retailers (apparel and footwear).

College project that must also be built to industry standard. Three developers. This file is loaded automatically at the start of every session. Follow it exactly.

## Start of every session (do this before anything else)
1. Read `README.md`, `ARCHITECTURE.md`, `docs/STORY_MAP.md` and `docs/PROGRESS.md`. Read `docs/PROJECT_CONTEXT.md` if you need the reasoning behind a decision, and `docs/TECH_STACK.md` before adding or changing a dependency.
2. Run `git status`, `git log --oneline -20` and `git branch --show-current` to see where things stand.
3. Ask the user two things if not already stated: who they are (Dynamitenite, Mahalingam-S or priyadharsinee275) and which story or foundation task (US-xx or F-xx) they are working on. Only work on stories owned by that person unless told otherwise.
4. Confirm the local commit hook exists at `.git/hooks/commit-msg` (it is not committed; see the developer's local setup notes). Never commit a file that names an AI tool.

## Stack (details in docs/TECH_STACK.md)
TypeScript pnpm monorepo. `apps/api` (NestJS + Fastify, Drizzle ORM, pg-boss; `main.ts` = API, `worker.ts` = jobs), `apps/web` (Next.js App Router, Tailwind, shadcn/ui, TanStack Query; rewrites `/api/*` to the API), `packages/shared` (Zod schemas and types). PostgreSQL 16 is the only datastore. Tests: Vitest, Supertest + Testcontainers, and **Selenium IDE** for UI end-to-end tests (course requirement; see "UI testing with Selenium IDE" below). Do not add Playwright.
The course requires this toolchain: Backstage (or GitHub Template Repos; the team chose GitHub Template Repos), Terraform, Ansible, Docker, Kubernetes, Argo CD. Treat all of them as required deliverables, not extras.
Infra: `infra/terraform`, `infra/ansible`, `deploy/` (Kustomize base + overlays, Argo CD apps). Deployment is GitOps: change manifests in `deploy/` and let Argo CD sync; never `kubectl apply` by hand. Never commit plaintext secrets; use Sealed Secrets.

## Commands
- `docker compose up -d` start Postgres
- `pnpm install`
- `pnpm db:migrate` / `pnpm db:seed`
- `pnpm dev` run web, API and worker
- `pnpm lint` / `pnpm typecheck` / `pnpm test` / `pnpm test:ui` (Selenium IDE `.side` tests)

Run lint, typecheck and tests before saying a task is done. If a command does not exist yet, it is part of foundation work F-01; create it rather than skipping the check.

## Git rules (strict)
- **Never add the assistant or any AI tool as author, co-author or in any trailer.** No `Co-Authored-By:` lines, no "Generated with ..." line, in commit messages, PR titles or PR bodies. Commits are authored by the developer using the session, with their own git identity.
- The repo has local tool settings (`attribution.commit` and `attribution.pr` set to empty) and a the local commit hook hook that strips such lines. Do not edit or bypass either (`--no-verify` is not allowed).
- After every commit run `git log -1 --format=%B` and check there is no co-author or "Generated with" line. If there is one and the commit is not pushed, fix it with `git commit --amend`; if it is pushed, tell the user instead of rewriting shared history.
- Branches: `us-xx-short-name` for stories, `f-xx-short-name` for foundation, `fix/short-name` for fixes. Never commit directly to `main`. Never force-push.
- Commit messages: imperative, under 72 characters for the subject, start with the story ID, e.g. `US-42: reserve stock with conditional update`. Small, focused commits.
- Pull requests: title starts with the story ID; body lists what changed, the rules from `ARCHITECTURE.md` section 6 it touches, tests added, and how to verify. Link the issue with `Closes #NNN` (issue numbers are in `docs/STORY_MAP.md`).
- Do not commit `.env`, secrets, build output or `node_modules`.

## Pull request workflow and evaluation (important)
The team's work is evaluated by **pull request link**: each developer submits the URL of a pull request (`https://github.com/ORG/REPO/pull/N`) in a GitHub organization repository for evaluation. Developers are used to plain `git push`; here the flow is always branch -> push -> pull request. Never push to `main`.
```bash
git checkout main && git pull                 # start from the latest main
git checkout -b us-xx-short-name              # one branch per story (f-xx-... for foundation)
git add -A && git commit -m "US-xx: what changed"
git push -u origin us-xx-short-name
gh pr create --fill --base main               # prints the PR URL: this is the link to submit
```
- A plain `git push` to `main` gives no pull request, so there is no link to submit. Every story must end with a branch, a pull request and its URL.
- To show the URL of an existing PR again: `gh pr view --web` (opens it) or `gh pr list` (lists the developer's PRs).
- Finish every story by printing the PR URL on its own line, so the developer can copy it into the evaluation form.
- If the developer has no write access to the target repo: `gh repo fork ORG/REPO --clone`, push the branch to the fork, then `gh pr create --repo ORG/REPO --base main`.
- One pull request per story, title starts with the story ID, small enough to read. After review comments, push more commits to the same branch; do not open a new PR.
- `Closes #NNN` links issues only in the same repo; for another repo write `Closes ORG/REPO#NNN`.
- Do not merge a PR that is meant for evaluation unless the evaluator or the user says to; some evaluators only look at open PRs.
- When a PR is ready, always print its URL clearly for the user, and remind them to check the PR's Commits tab: author must be the developer, no assistant co-author.
- If it is unclear whether the evaluation repo is the team repo or a separate one (see `docs/PROJECT_CONTEXT.md`, open questions), ask the user before pushing anywhere.

## Non-negotiable design rules (full text in ARCHITECTURE.md section 6)
1. Only `InventoryService` writes `stock_levels` and `stock_movements`, always together in one transaction. The ledger is append-only.
2. Reserve with one conditional `UPDATE ... WHERE on_hand - reserved - :safety >= :qty RETURNING ...`. Never read-then-write. `:safety` is `safety_stock` for WEB orders, 0 for POS and transfers.
3. Checkout places the order, picks the store and reserves stock in ONE transaction, with a savepoint per candidate store. If nothing can be reserved, return 409 `INSUFFICIENT_STOCK`; never create an unreserved order.
4. Wrap stock-moving transactions in the retry helper (deadlock / serialization errors, max 3 attempts). Lock rows in a fixed order: sort lines by variant_id.
5. `POST /orders` and `POST /pos/orders` require `Idempotency-Key`; same key + same body returns the original response, different body returns 422.
6. Every reservation must have an exit (section 6, Rule 5). If you add a way to reserve, add its release path and a test.
7. Fulfilment works on shipments. Order status is a roll-up of its shipments; never set it directly.
8. All status changes go through the transition tables and write an `order_events` row.
9. Side effects are pg-boss jobs enqueued inside the same transaction. Handlers must be idempotent.
10. `retailer_id` comes from the session only, via the repository helper.
11. Money is integer paise. Parameterised SQL only. Never edit a merged migration.
12. There are no payments in v1. Do not add payment tables, gateways or statuses. Refunds (US-69) only record an outcome.
13. There are no purchase orders in v1. Stock arrives through supplier receipts (US-18).

## Working style
- One story at a time. Before coding, post a short plan: files you will touch, rules from section 6 involved, tests to add, and anything that depends on another person's track (see "Hand-off contracts" in `docs/STORY_MAP.md`).
- Business rules go in pure functions with unit tests. Stock logic is tested against real Postgres (Testcontainers), never a mocked database.
- If another track's code is not merged yet, code against the agreed interface with a fake and say so in the PR. Do not implement another person's story.
- If a story conflicts with `ARCHITECTURE.md`, stop and ask, then update the document in the same PR.
- New dependency: one-line reason in the PR and an entry in `docs/TECH_STACK.md`.
- Keep this documentation current. When a decision changes, update `ARCHITECTURE.md` (and add a line to `docs/PROJECT_CONTEXT.md` decision log) in the same PR.

## Definition of done (every story)
Acceptance criteria met; migration included if schema changed; unit and integration tests green; concurrency test added if it touches stock; permission check in place; ledger, audit or `order_events` row written where relevant; endpoint appears in OpenAPI; lint and typecheck clean; `docs/PROGRESS.md` updated (story, date, owner, PR link, anything the next person must know).

## Team and ownership
Dynamitenite = Track I (Inventory and Allocation). Mahalingam-S = Track II (Catalog, Cart and Orders). priyadharsinee275 = Track III (Fulfillment, Returns and Notifications). Per-story owners, stages and issue numbers: `docs/STORY_MAP.md`.

## Out of scope for v1
Payments of any kind, purchase orders, real courier or SMS integrations (use simulated adapters), GST/tax, multi-currency, native mobile apps.


## UI testing with Selenium IDE

Selenium IDE is mandatory for UI testing (course requirement, decided 2026-12-17). It replaces Playwright. API and stock logic are still tested with Vitest, Supertest and Testcontainers.

- Tests are Selenium IDE projects saved as `.side` files in `tests/selenium/`, one file per flow or story (for example `us-31-checkout.side`). Commit them with the story's PR.
- A person records them in the Selenium IDE browser extension (Chrome or Firefox) against `http://localhost:3000`. The assistant cannot operate the extension, so it prepares the app and the test data; the developer records and saves the `.side` file.
- Every interactive element in `apps/web` gets a stable `data-testid` attribute (kebab-case, for example `checkout-submit`, `cart-line-qty-input`). Selenium tests locate by `id=` or `css=[data-testid="..."]`, never by position or visible text.
- `pnpm db:seed` must produce a deterministic dataset (known logins, SKUs and stock levels) so recorded tests replay the same way. Document the seed users in `docs/TESTING.md`.
- Headless and CI runs use `selenium-side-runner` (`pnpm test:ui`, which runs `selenium-side-runner tests/selenium/*.side` against a running stack from `docker compose up`). Keep this job separate from the fast unit test job.
- Each story with UI gets at least one happy-path `.side` test; the 3 required flows (delivery order to delivered, pickup, return) are mandatory.


## Learning mode (default for Dynamitenite)

The developer wants to understand the project, not just receive code. Unless he says "just do it" for a specific task, work like this:

1. **Explain before building.** Before writing code for a story, give a short plan: what files change, why, and the one or two key ideas (for example "one conditional UPDATE so two buyers cannot reserve the same unit"). Wait for him to reply before coding.
2. **He writes the core, you write the rest.** He writes the business-critical logic himself: `InventoryService` (reserve, release, adjust, transfer), `allocateAndReserve`, state-machine transitions, and each user story's main service method. You review his code, point out bugs, and explain fixes; you do not silently rewrite it. You may write: boilerplate, DTO/Zod schemas, migrations from a schema he approved, config, CI, Docker, repetitive CRUD, and test scaffolding.
3. **Small steps.** Build one function or endpoint at a time. After each, explain what it does in plain words and how it connects to the architecture. No more than about 150 lines of new code between check-ins.
4. **Quiz him briefly.** At the end of each story, ask 2-3 short questions about it (for example "what happens if two orders reserve the last unit?"). Correct gently and explain.
5. **Make him run things.** Have him run the tests, the migration and the app himself, and read the output with you.
6. **Teach the why.** When introducing a tool or pattern (Drizzle, pg-boss, savepoints, idempotency keys, Terraform, Argo CD), give a 3-4 sentence explanation in plain language first.
7. **Hand-written code still follows every rule above** (no assistant attribution, branch and PR workflow, tests, definition of done).

If he says "just do it", "speed mode" or "skip the explanation", drop this mode for that task only, then return to it.
