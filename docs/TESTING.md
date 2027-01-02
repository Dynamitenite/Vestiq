# Testing

## Unit and integration tests (Vitest)
```bash
pnpm test        # builds packages/shared, then runs every project
```
- `packages/shared/src/*.test.ts`: environment validation.
- `apps/api/test/*.test.ts`: API routes through Supertest. No Docker needed.
- `apps/api/test/db/*.test.ts`: tests on a real Postgres 16, started by Testcontainers. **Docker must be running.** They never touch your development database.
- Tests never read `.env`; they pass the settings they need to `loadEnv()`.

Run one part:
```bash
pnpm build:shared
pnpm vitest run --project api      # without Docker
pnpm vitest run --project api-db   # with Docker
```

To write a database test, use the helpers in `apps/api/test/db/test-database.ts`:
- `createTestDatabase()` gives the test file its own migrated database. History tables cannot be emptied, so we copy a database instead of cleaning one.
- `createShop(db)` adds a retailer with a customer, a store and a variant.
- `expectRejected(write, { constraint })` passes only if Postgres refused the write for that reason.

To test a controller or guard without the whole app, give `buildApp(TestModule, 'fatal')` from `apps/api/src/create-app.ts` a small module of your own. It has the same error shape and logging as the real API. See `apps/api/test/errors.test.ts`.

To test that a stock change is safe when requests arrive together, run them with `Promise.all`. See `transaction.test.ts` (a real deadlock) and `idempotency.test.ts` (20 parallel repeats) in `apps/api/test/db/`.

## UI tests (Playwright)
One time per machine:
```bash
pnpm exec playwright install chromium
```
Then start the stack and run the tests in a second terminal:
```bash
docker compose up -d
pnpm db:migrate
pnpm db:seed     # the tests sign in as the demo users
pnpm dev
pnpm test:ui
```
- Specs live in `tests/e2e/`, one file per flow or story, for example `us-31-checkout.spec.ts`.
- Sign in with `signIn(page, email)` from `tests/e2e/sign-in.ts`.
- Locate elements with `page.getByTestId(...)`. Every interactive element needs a `data-testid`.
- `pnpm exec playwright codegen http://localhost:3000` records a first draft. Add assertions before committing.
- `us-01-login.spec.ts` enters one wrong password per run. After 10 in 15 minutes the login limit answers instead; restart the API to reset it.
- `us-02-register.spec.ts` adds one customer (`us-02-...@vestiq.test`) to the database per run, and uses 2 of the 30 registrations allowed in 15 minutes; restart the API to reset the count.
- `us-03-reset-password.spec.ts` asks for one reset link for `customer@vestiq.test` per run. After 5 in 15 minutes the limit answers instead; restart the API to reset the count. The test of a successful reset simulates the answer of the API, because the real link is only printed in the API terminal. To try the real one, see below.
- `us-04-profile.spec.ts` changes the name and phone of `customer@vestiq.test`. `pnpm db:seed` resets them.
- `us-08-add-store.spec.ts` adds one store to the database per run, with a code that starts with `E`. Stores cannot be deleted in the app; recreate the database to remove them.

## Try a password reset by hand
1. With `pnpm dev` running, open `http://localhost:3000/login` and choose "Forgot password?".
2. Enter `customer@vestiq.test`. The API prints the link in the terminal of `pnpm dev`.
3. Open the link, set a new password and sign in with it. The same link is refused the second time.
4. Run `pnpm db:seed` to bring back the demo password.

## Seed users
`pnpm db:seed` creates these. The password of all four is `Vestiq-demo-1`. Running it again resets them. It refuses to run with `NODE_ENV=production`.

| Email | Role | Page after sign-in |
|---|---|---|
| `admin@vestiq.test` | ADMIN | `/admin` |
| `manager@vestiq.test` | STORE_MANAGER | `/store` |
| `staff@vestiq.test` | STORE_STAFF | `/fulfilment` |
| `customer@vestiq.test` | CUSTOMER | `/account` |

## Seed stores
`pnpm db:seed` also creates these for the demo retailer. The addresses are made up. Running it again resets these six and leaves other stores alone.

| Code | Name | Pincode | Services |
|---|---|---|---|
| `RSP` | RS Puram | 641002 | ships, pickup |
| `GDP` | Gandhipuram | 641012 | ships, pickup |
| `PLM` | Peelamedu | 641004 | ships, pickup |
| `SBC` | Saibaba Colony | 641011 | ships, pickup |
| `SGN` | Singanallur | 641005 | ships, pickup |
| `CWH` | Coimbatore Warehouse | 641021 | ships |

It also adds 15 Coimbatore pincodes (`apps/api/src/db/demo-stores.ts`). The positions are approximate. To try the Add Store form with a pincode that no demo store uses, take 641035 (Saravanampatti).

F-05 adds the fixed SKUs and the stock levels the UI tests rely on, and assigns the manager and staff to a store.
