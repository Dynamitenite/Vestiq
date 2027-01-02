# Progress log

Living status file. Update it at the end of every story or foundation task (it is part of the definition of done). Newest entries at the top of the log. Keep it factual: what changed, where, what the next person must know.

## Snapshot (update this block each time)
- **Date:** 2027-01-03
- **Phase:** Stage 0 (foundation) in progress; F-01 to F-04, US-01 to US-04 merged; US-08 has an open pull request, waiting for review.
- **Repo state:** monorepo skeleton with web, API, worker and local Postgres, all 37 tables with migrations and triggers, `/ready`, database tests, the shared helpers in `apps/api/src/common/`, login with sessions, roles and permissions, customer registration, password reset, a profile page for customers, and a store directory with an Add Store form (on its branch). No stock or order logic yet.
- **Board state (GitHub Project):** US-01, 02, 03, 04, 05, 06, 07, 08, 09, 10 (Epic 1) are In Progress, still assigned round-robin; the other 65 are To do. The target division in `docs/STORY_MAP.md` has not yet been applied to the board.
- **Blockers / decisions pending:** see "Open questions" in `docs/PROJECT_CONTEXT.md`.

## Next actions (in order)
1. Reassign GitHub issues to match `docs/STORY_MAP.md` (Epic 1 stories in progress stay with current owners).
2. Create GitHub issues for foundation tasks F-01 to F-12.
3. Dynamitenite: F-06 and F-07 (F-01 to F-04 and US-01 to US-04 are merged). priyadharsinee275: the rest of F-05 seed, F-09 shipment state table, F-10 job runner, F-12 DevOps Tier 1, in parallel.
4. Stage 1 (26 stories) as one thin end-to-end slice. Merge order for checkout: F-06, then US-40/41/42 as `allocateAndReserve` (F-07), then US-33.
5. DevOps Tier 1 running on staging by the end of Stage 1. The course requires the full toolchain (Terraform, Ansible, Docker, Kubernetes, Argo CD, GitHub Template Repos), so tiers 2 to 4 are mandatory, not stretch; plan them from Stage 1 onward.

## Stage tracker
| Stage | Stories | Status |
|---|---|---|
| 0 Foundation | F-01 to F-12 | In progress (F-01 to F-04 done) |
| 1 One delivery order end to end | 26 | US-01 and US-02 done, US-08 in review |
| 2 Pickup, transfers, exceptions, returns | 29 | Not started |
| 3 Polish | 20 | US-03 and US-04 done, the others not started |

## Log
Format: `YYYY-MM-DD | who | US-xx or F-xx | what | PR link | notes for the next person`

- 2027-01-03 | Dynamitenite | US-08 | Add a store: directory at `/admin/stores`, form at `/admin/stores/new`, `GET /stores` and `POST /stores` (admins only), six demo stores and 15 Coimbatore pincodes in the seed. Also fixed, from US-04: clearing the phone in My Profile failed. priyadharsinee275 remains the owner and reviewer; Dynamitenite is implementing it | https://github.com/Dynamitenite/Vestiq/pull/10 | **Everyone:** run `pnpm db:migrate` (new `stores.phone`, and store codes must be in capitals) and `pnpm db:seed`. No new package. To load data in a server page, use `getApi` from `apps/web/lib/session.ts`. Restart `pnpm dev` after a change in `packages/shared`: the API does not pick it up by itself. **US-09:** reuse `storeSchema` and copy the position again when the pincode changes. **US-10:** the directory does not show yet that a store is inactive. **US-31:** `GET /stores` is for admins only, so customers need their own list of pickup stores. **F-05:** the seed leaves existing pincodes alone, so load the full list with an update if it should replace the approximate positions.

- 2027-01-02 | Dynamitenite | US-03 | Reset a forgotten password: pages `/forgot-password` and `/reset-password`, `POST /auth/password/forgot` and `POST /auth/password/reset`, single-use links that expire after 30 minutes, request limits. New `notifications` module with `NotificationChannel` and a version that prints to the API terminal. Mahalingam-S remains the owner and reviewer; Dynamitenite is implementing it | https://github.com/Dynamitenite/Vestiq/pull/9 | **Everyone:** no migration, no new package. There is no real email yet: the link is in the terminal of `pnpm dev`, and with `NODE_ENV=production` nothing is sent. To change a password anywhere else, also call `SessionService.revokeAll` in the same transaction. **priyadharsinee275 (US-59 to US-62):** the `notifications` module is yours; only the interface and the terminal version exist, and no rows are written to the `notifications` table. To send real email, change `useClass` in `notifications.module.ts`. **US-05:** use `createToken` and `hashToken` (`modules/iam/token.ts`) for invitations, and export and reuse `newPasswordFields` and `passwordsMatch` (`packages/shared/src/auth.ts`) for the password. **F-10:** the reset link is sent from the API process; move it to a job with only an id in the job data.

- 2027-01-02 | Dynamitenite | US-02 | Customer registration: page `/register`, `POST /auth/register`, limit of 30 registrations per address in 15 minutes, links from the home and login pages. priyadharsinee275 remains the owner and reviewer; Dynamitenite is implementing it | https://github.com/Dynamitenite/Vestiq/pull/8 | **Everyone:** no migration, no new package. Registering does not sign in: the customer goes to `/login?registered=1`. For pages without a sign-in, use `AuthPage` (`components/auth-page.tsx`). When the API refuses a form, `error.fields` of `ApiError` has the message for each field. **US-03, US-05:** move the password rule out of `registerSchema` (`packages/shared/src/auth.ts`) and share it; `nameSchema` is in `profile.ts`. **US-05:** an invited email can already have a customer account, because an email is unique per retailer.

- 2027-01-02 | Dynamitenite | US-04 | My Profile page at `/account/profile`, `PATCH /me`, `phone` in `GET /me`, new permission `profile.edit` (customers only). Also fixed: inputs turned grey when the computer uses dark mode | https://github.com/Dynamitenite/Vestiq/pull/7 | **Everyone:** no migration, no new package. For forms in `apps/web`, use `FormField` (`components/form-field.tsx`) and the helpers in `lib/form.ts`; `patchApi` is next to `postApi`. In browser tests, use `signIn` from `tests/e2e/sign-in.ts`. The `dark:` styles are off until Vestiq has a dark theme. **US-32:** use `phoneSchema` from `@vestiq/shared` for the phone of an address; it allows an empty one, so check for null if the phone is required there. **US-59 to US-62:** `users.phone` can be null.

- 2027-01-02 | Dynamitenite | US-01, F-03 | Login, logout, `GET /me`, sessions, guards, permission map, login limit, four demo users, login page and a start page per role, API docs at `/api/docs` | https://github.com/Dynamitenite/Vestiq/pull/6 | **Everyone:** run `pnpm install` and `pnpm db:seed`; `.env` needs no change. Every new route needs a signed-in user: add `@RequirePermission(...)` to staff routes, because without it customers get in too, and call `assertStoreAccess` for anything at one store. Get the user with `@CurrentUser()`, and check input with `@Body({ schema })`. In `apps/web`, call `requireRole` first in every private page, `postApi` for changes, and import from `@vestiq/shared/browser` in client components. **US-02:** reuse `hashPassword`, `SessionService.create` and `DEFAULT_RETAILER_ID`. **US-03:** a password reset must also end the user's sessions; that method does not exist yet. **F-05:** extend `seed-demo.ts` and keep the four users, the UI tests sign in with them. **F-12:** set `WEB_ORIGIN`, and keep the API reachable only through the web app (section 11).

- 2027-01-01 | Dynamitenite | rename | StoreFlow renamed to Vestiq: packages `@vestiq/*`, database and Compose project `vestiq`, logo on home page | https://github.com/Dynamitenite/StoreFlow/pull/4 | **Everyone:** run `docker compose -p storeflow down`, set the four database lines in `.env` as in `.env.example`, then `pnpm install`, `docker compose up -d`, `pnpm db:migrate`. The new database starts empty. Unmerged branches must import `@vestiq/shared`.

- 2027-01-01 | Dynamitenite | F-04 | Shared helpers in `apps/api/src/common/`: one error shape, request id logging, `withTransaction`, `idempotent`, `tenantDb`; 49 new tests | https://github.com/Dynamitenite/StoreFlow/pull/3 | **Everyone:** throw `AppError` for errors the caller should see, and add new codes in `packages/shared/src/errors.ts`. Use `tenantDb` for every query; plain `db.select()` sees all retailers. Code inside `withTransaction` can run more than once, so it must only touch the database. Log the error itself, not `error.message`, which can hold customer data. API logs are now JSON lines. **F-03:** take `retailerId` for `tenantDb` from the session. **F-07:** rethrow when `isRetryable(error)` is true. **F-08:** orders keep their own key, so use `hashRequest` (include the user id), not `idempotent`. **F-10:** expired rows in `idempotency_keys` need a cleanup job.

- 2027-01-01 | Dynamitenite | F-02 | All 37 tables (`apps/api/src/db/schema/`), baseline and trigger migrations, shared database client, `/ready`, 18 tests on real Postgres | https://github.com/Dynamitenite/StoreFlow/pull/2 | **Everyone:** run `pnpm install` and `pnpm db:migrate`; `pnpm test` now needs Docker. Link tables with `tenantKey` and `tenantFk`. Read "Checks the code must make" in `ARCHITECTURE.md` section 5 (US-63, US-69, F-07). Emails are stored in lower case. **F-05:** history tables cannot be emptied, so reset by recreating the database. **F-08:** take the order number as the last step of checkout. **F-10, US-03, US-05:** no raw reset or invitation links in job data.

- 2027-01-01 | Dynamitenite | F-01 | pnpm monorepo: `packages/shared` (env validation), `apps/api` (`/health`, `/api/v1/version`, worker placeholder, Drizzle wiring), `apps/web` (home page, `/api` rewrite), Docker Compose Postgres 16, Playwright setup | https://github.com/Dynamitenite/StoreFlow/pull/1 | `/ready` is added in F-02 with the DB client. Web port is fixed at 3000. Next rewrites are fixed at build time, so F-12 must set `API_URL` when building the web image.

- 2026-12-16 | planning | docs | Architecture, tech stack, story map, project context, the assistant rules written | n/a | Start with Next actions above

- 2026-12-24: Decision: Playwright for UI tests (replaces Selenium IDE). F-01 follow-up: add `tests/e2e/`, `playwright.config.ts`, `pnpm test:ui` script, `docs/TESTING.md`.

- 2026-12-17: Decision (superseded on 2026-12-24): Selenium IDE for UI tests (replaces Playwright). F-01 follow-up: add `tests/selenium/`, `pnpm test:ui` script, `docs/TESTING.md`.

- 2026-12-17: Decision: Dynamitenite wants hands-on involvement. Learning mode added to AGENT_RULES.md; he writes core stock logic himself.
