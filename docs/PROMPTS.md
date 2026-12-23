# Prompts for the assistant

Paste these into the assistant opened at the repo root. Replace the bracketed parts.

## 1. Resume work in the assistant (use at the start of any new session or new account)
Use this in a terminal, inside the repo. the assistant reads the files itself.
```
I am [Dynamitenite | Mahalingam-S | priyadharsinee275] on the StoreFlow project.
Follow the "Start of every session" steps in AGENT_RULES.md: read README.md, ARCHITECTURE.md,
docs/STORY_MAP.md and docs/PROGRESS.md, check git status and recent commits, and make sure
the local commit-msg hook is installed in .git/hooks. Remember the rules in AGENT_RULES.md: all work goes through
branches and pull requests (the PR link is what gets evaluated), never push to main, and never add
the assistant as author or co-author. Then tell me in under 10 lines: what is done, what is in progress on
my track, what I am blocked on, and what you suggest I do next. Do not write code yet.
```

## 1b. Resume work in a chat assistant (planning, questions, report; no repo access)
Attach `AGENT_RULES.md`, `ARCHITECTURE.md`, `docs/PROJECT_CONTEXT.md`, `docs/STORY_MAP.md` and `docs/PROGRESS.md` (latest versions), then paste:
```
I'm continuing a college project, StoreFlow (Team-08), with two other developers. The attached files
are the full project documentation: AGENT_RULES.md (rules, including the pull request workflow and the
no-the assistant-co-author rule), ARCHITECTURE.md (the design), PROJECT_CONTEXT.md (decisions and history),
STORY_MAP.md (75 user stories, owners, stages) and PROGRESS.md (current status). Read them all before
answering and treat ARCHITECTURE.md as the source of truth. I am [name]. Summarise in under 10 lines
where the project stands and what I should do next, then wait for my instructions. Don't change any
decision recorded in the files without asking me.
```

## 2. Start a story
```
Work on [US-xx title]. It is owned by [name]; see its row in docs/STORY_MAP.md for module, stage,
issue number and notes.
First post a plan: files to touch, which rules from ARCHITECTURE.md section 6 apply, tests to add,
and any dependency on another person's track (use a fake against the agreed interface if needed).
Wait for my OK, then implement on branch us-xx-short-name, with small commits starting with the
story ID. Run lint, typecheck and tests. Open a pull request that closes issue #[number].
Update docs/PROGRESS.md. Do not add yourself as author or co-author anywhere.
```

## 3. Stage 0 foundation (Dynamitenite: F-01, F-02, F-04; seed F-05 is priyadharsinee275's)
```
Do foundation tasks F-01, F-02 and F-04 from docs/STORY_MAP.md, one branch per task.
F-01: pnpm monorepo (apps/api NestJS+Fastify, apps/web Next.js, packages/shared), strict TypeScript,
ESLint, Prettier, Vitest, docker-compose.yml with Postgres 16, Zod-validated env, and the scripts
listed under Commands in AGENT_RULES.md. Do not add any git hook setup to the repo.
F-02: Drizzle baseline schema and migrations for every table in ARCHITECTURE.md section 5 (including
suppliers and stock_receipts, no payments), CHECK constraints on stock_levels, the trigger that
rejects UPDATE/DELETE on stock_movements, unique (retailer_id, idempotency_key) on orders.
F-04: transaction + retry helper (deadlock 40P01 and serialization 40001, max 3 attempts with jitter),
idempotency helper, the single error response shape, request-id logging with pino, and a repository
helper that always adds retailer_id from the session.
Show me the schema for review before running migrations. Then F-05 seed data.
```

## 4. Auth skeleton (Dynamitenite, F-03 together with US-01)
```
Do F-03 with US-01: users, sessions and invitations tables are already in the schema. Implement
argon2id hashing, session cookie (httpOnly, SameSite=Lax), login/logout, a role guard driven by one
permission map file (ARCHITECTURE.md section 11), and the tenant context that supplies retailer_id.
Expose a small interface the other auth stories (US-02, 03, 05, 06) can build on, and document it
in docs/PROGRESS.md.
```

## 5. InventoryService and allocateAndReserve (Dynamitenite)
```
Do F-06 then F-07. F-06: InventoryService with reserve, release, commitSale, receive, adjust,
transferOut, transferIn, restock; every method writes stock_levels and stock_movements in the same
transaction; reserve is one conditional UPDATE ... RETURNING (Rule 2). F-07: allocateAndReserve(tx,
order) covering US-40 (eligible stores), US-41 (rankStores, a pure function with unit tests) and
US-42 (reserve with a savepoint per candidate store, Rule 1). Write concurrency tests 1 and 9 from
ARCHITECTURE.md section 12 against real Postgres.
```

## 6. Checkout (Mahalingam-S, after F-07 or against a fake)
```
Do US-33 (and F-08). placeOrder runs in ONE transaction: insert order with Idempotency-Key, call
allocateAndReserve, write shipments, order_events and enqueue jobs. 409 INSUFFICIENT_STOCK if nothing
can be reserved. Same key + same body returns the original response; different body returns 422. Add
POST /pos/orders (Rule 8). No payment step anywhere. Add concurrency tests 1 and 2.
```

## 6b. Open a pull request for evaluation
```
Commit my work on a branch named us-xx-short-name (create it from an up-to-date main), push it, and
open a pull request that closes issue #NNN. Follow the "Pull request workflow and evaluation" section
of AGENT_RULES.md. Print the PR URL at the end and remind me to check the Commits tab for the author and
for any the assistant co-author line.
```

## 7. Review a pull request
```
Review this branch against AGENT_RULES.md and ARCHITECTURE.md section 6. Check: only InventoryService
writes stock, every reservation has a release path, status changes use the transition tables,
retailer_id is scoped, money is integer paise, no payment code, migrations are new files, tests
cover the change, no co-author or "Generated with" text in commits. List problems by severity.
```

## 8. End of day
```
Update docs/PROGRESS.md (snapshot, log entry, next actions) with what we did today, PR links, and
anything the next person must know. Do not commit to main.
```


## Prompt 9: turn learning mode on or off

On: "Use learning mode from AGENT_RULES.md for this story: explain the plan first, let me write the core logic, and quiz me at the end."
Off for one task: "Speed mode for this task only: just build it, then give me a short summary of what you did."
