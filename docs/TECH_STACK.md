# Technology stack

Everything is TypeScript in one pnpm monorepo. No Redis, no separate search engine, no microservices: the fewer moving parts, the more time for correctness and tests.

Version policy: use current stable (LTS for Node) at project start, pin exact versions in `package.json` and the lockfile, and record upgrades in `docs/PROGRESS.md`. Any new dependency needs a one-line reason in its PR and a row here.

## Application
| Layer | Technology | Why |
|---|---|---|
| Language / tooling | TypeScript (strict), Node.js LTS, pnpm workspaces, ESLint, Prettier | One language, shared types between web and API |
| Frontend | Next.js (App Router), React, Tailwind CSS, shadcn/ui, TanStack Query | Fast to build forms, tables and the size-by-store stock grid |
| API | NestJS on the Fastify adapter | Module boundaries match the design, guards for permissions, DI for testing |
| Validation / contracts | Zod in `packages/shared`; OpenAPI served at `/api/docs` | One schema for API validation and frontend forms; generated API docs |
| Database | PostgreSQL 16 | Transactions, row locks, CHECK constraints, triggers, savepoints, full-text search |
| ORM / migrations | Drizzle ORM + drizzle-kit | Typed queries; raw SQL where concurrency matters |
| Background jobs | pg-boss | Queue inside Postgres so jobs are enqueued in the business transaction; no Redis |
| Search | Postgres full-text + `pg_trgm` | Enough for thousands of SKUs |
| Auth | httpOnly session cookie, `sessions` table, argon2id | Simple, revocable, safe |
| Logging / errors | pino (request id on every line), Sentry | Traceability and error tracking |

## Pinned versions (F-01)
| Package | Version | Why / note |
|---|---|---|
| pnpm | 12.29.0 | Same package manager on every machine |
| TypeScript | 6.0.3 | Stay on 6.x: TypeScript 7 breaks the Nest CLI build |
| NestJS | 12.8.0 (CLI 12.1.0) | ESM only, so `api` and `shared` use `"type": "module"` and NodeNext |
| `@swc/core`, `@swc/cli` | 1.15.47, 0.8.2 | Nest builder. Held on 1.15: 1.16 refuses to load when other Windows accounts can write to parent folders |
| unplugin-swc | 2.0.0 | Emits decorator metadata in Vitest, which Nest injection needs |
| Vitest, Supertest | 5.1.2, 7.3.2 | Unit and API tests |
| `@testcontainers/postgresql` | 12.2.4 | Starts a throwaway Postgres 16 for the database tests (F-02). Its optional install scripts are blocked in `pnpm-workspace.yaml` |
| Next.js, React, Tailwind CSS | 16.5.3, 19.3.1, 4.3.5 | Web app |
| Zod | 4.6.7 | Environment validation and shared schemas |
| Drizzle ORM, drizzle-kit, pg | 0.45.4, 0.31.11, 8.23.1 | `pg` is the Postgres driver Drizzle uses |
| ESLint, typescript-eslint, Prettier | 10.17.0, 8.77.0, 3.10.3 | Lint and format |
| Playwright | 1.66.1 | UI tests |
| `@fastify/cookie` | 11.1.6 | Reads and writes the session cookie (US-01) |
| `@nestjs/swagger`, `@fastify/static` | 12.2.0, 10.1.12 | API docs at `/api/docs`; the second one serves its page (US-01). The install tracker it pulls in is blocked in `pnpm-workspace.yaml` |
| `@tanstack/react-query` | 5.109.0 | Loading, error and retry state of API calls in the browser (US-01) |
| shadcn/ui: `radix-ui`, `class-variance-authority`, `cn` | 1.10.1, 0.7.1, 0.5.2 | Accessible form parts, copied into `apps/web/components/ui`. Add more with `pnpm dlx shadcn add <name>` in `apps/web` (US-01) |

argon2id and the login limit need no package: Node.js has argon2 built in, and the limit is `apps/api/src/common/attempt-limiter.ts`.

## Testing
| Level | Technology |
|---|---|
| Unit | Vitest (allocation ranking, transition tables, totals, permission map) |
| Integration + concurrency | Vitest + Supertest + Testcontainers (real Postgres); parallel requests for the stock tests |
| End to end | Playwright: delivery order to delivered; pickup; return. Tests are in `tests/e2e/`; run in CI with `playwright test` |

## DevOps and GitOps (built in tiers; see ARCHITECTURE.md section 14)
Course toolchain requirement: Backstage (or GitHub Template Repos), Terraform, Ansible, Docker, Kubernetes, Argo CD. All of these are required; only tier 5 is optional.
| Tier | Technology | Purpose |
|---|---|---|
| 1 | Docker (multi-stage, non-root), Docker Compose, GitHub Actions, GitHub Container Registry | Same image from laptop to server; CI on every pull request; auto-deploy `main` to staging |
| 2 | k3s (Kubernetes), Kustomize, Argo CD, CloudNativePG, Sealed Secrets, Traefik, cert-manager | Self-healing runtime; the live system always matches Git; Postgres with backups; encrypted secrets; TLS |
| 3 | Terraform, Ansible | Infrastructure and server setup as code (required by the course toolchain) |
| 4 | GitHub Template Repos (chosen over Backstage on 2026-12-16) | Developer scaffolding: starter repos for web, API and infrastructure (required by the course toolchain) |
| 5 (stretch) | Prometheus + Grafana, HorizontalPodAutoscaler | Metrics, dashboards, alerts, autoscaling |

## Simulated integrations (interfaces with fake implementations)
`NotificationChannel` (console/DB, optional email), `CourierGateway` (fake tracking numbers and statuses). No payment gateway in v1.

## Developer workflow
the assistant for implementation, GitHub Projects for the backlog (75 stories, three assignees), GitHub pull requests with CI required. the assistant never appears as author or co-author (see `AGENT_RULES.md` git rules).

## Why these and not others (short)
- Modular monolith over microservices: stock, orders and allocation must commit in one transaction.
- Postgres + pg-boss over Redis/Kafka: jobs and data commit together, one less system to run.
- Conditional `UPDATE` over application locks: the database decides atomically, no race windows.
- Session cookies over JWT: revocable, no token storage in the browser.
- NestJS over bare Express: forces the module structure the design relies on. If the team finds it too slow to learn, Fastify + a hand-rolled module layout is the fallback; record that in an ADR before switching.


## UI testing with Playwright

Playwright is the UI testing tool (decided 2026-12-24; replaces the 2026-12-17 Selenium IDE decision). API and stock logic are still tested with Vitest, Supertest and Testcontainers.

- Tests are TypeScript files in `tests/e2e/`, one file per flow or story (for example `us-31-checkout.spec.ts`). Commit them with the story's PR.
- Tests run against `http://localhost:3000` (set as `baseURL` in `playwright.config.ts`). `playwright codegen` can record a first draft; add assertions before committing.
- Every interactive element in `apps/web` gets a stable `data-testid` attribute (kebab-case, for example `checkout-submit`, `cart-line-qty-input`). Tests locate with `page.getByTestId(...)`, never by position.
- `pnpm db:seed` must produce a deterministic dataset (known logins, SKUs and stock levels) so tests behave the same on every run. Document the seed users in `docs/TESTING.md`.
- `pnpm test:ui` runs `playwright test` against a running stack from `docker compose up`, locally and in CI. Keep this job separate from the fast unit test job.
- Each story with UI gets at least one happy-path test; the 3 required flows (delivery order to delivered, pickup, return) are mandatory.
