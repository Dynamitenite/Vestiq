# Testing

## Unit and integration tests (Vitest)
```bash
pnpm test        # builds packages/shared, then runs every project
```
- `packages/shared/src/*.test.ts`: environment validation.
- `apps/api/test/*.test.ts`: API routes through Supertest.
- Tests never read `.env`; they pass the settings they need to `loadEnv()`.
- From F-02 on, integration tests use a real Postgres through Testcontainers, so Docker must be running.

## UI tests (Playwright)
One time per machine:
```bash
pnpm exec playwright install chromium
```
Then start the stack and run the tests in a second terminal:
```bash
docker compose up -d
pnpm dev
pnpm test:ui
```
- Specs live in `tests/e2e/`, one file per flow or story, for example `us-31-checkout.spec.ts`.
- Locate elements with `page.getByTestId(...)`. Every interactive element needs a `data-testid`.
- `pnpm exec playwright codegen http://localhost:3000` records a first draft. Add assertions before committing.
- With no specs yet, `pnpm test:ui` exits successfully.

## Seed users
Filled in by F-05, together with the fixed SKUs and stock levels the UI tests rely on.
