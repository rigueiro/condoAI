---
name: write-tests
description: Writes and runs CondoAI tests, choosing between Vitest unit tests (src/**/*.test.ts) and Playwright e2e specs (tests/e2e), and cleaning up test data afterwards. Use when adding or fixing tests, when a test fails, or after changing business logic, API routes, or user flows.
---

# Write tests

## Which kind

| Change | Test | Location | Run |
|--------|------|----------|-----|
| Pure logic: reducers, metrics, mappers, formatters, nav permissions | Vitest | `src/**/*.test.ts` next to the code | `pnpm test` |
| User flow across pages, auth, cookies, routing, role access | Playwright | `tests/e2e/*.spec.ts` | `pnpm test:e2e` |

Prefer extracting logic into a pure function in `src/lib/...` and unit-testing it over writing an e2e test. Examples: `src/lib/collections/dashboard-metrics.test.ts`, `src/lib/navigation/portal-links.test.ts`, `src/lib/mailto.test.ts`.

## Vitest

- Config: `vitest.config.mts`, alias `@` -> `src`, includes only `src/**/*.{test,spec}.{ts,tsx}`, runs in Node (no jsdom). Test logic, not components.
- Import from `vitest` explicitly (`describe`, `it`, `expect`). Name tests as behavior: "puts several recipients in BCC and drops blanks and duplicates".
- Pass dates and ids in as arguments, so tests don't depend on the current time.
- Don't import server modules that touch `.data/store.json`. Test the pure helpers in `storage.ts` instead.

## Playwright

Config: `playwright.config.ts`. It uses one worker and no parallelism, because all specs share `.data/store.json`. It starts `pnpm dev` itself and reuses a running server outside CI. Set `PLAYWRIGHT_BASE_URL` to test a deployed URL.

Conventions from `tests/e2e/login.spec.ts`:
- Demo credentials come from constants (`admin@condoai.pt` / `admin123`); import `SESSION_COOKIE` from `src/lib/auth/constants` rather than retyping it.
- Default locale is `pt`, so assert Portuguese labels (`Entrar`, `Endereço de email`) and add a separate `describe` for `en` when the locale matters.
- Prefer role- and label-based locators (`getByRole`, `getByLabel`). Avoid CSS selectors.
- Start from a clean session: `await page.context().clearCookies()`.
- Assertions on URLs use regex with the locale (`/\/pt\/dashboard/`). Use generous timeouts only for navigation after login.
- `tests/e2e/.auth/*.json` holds saved sessions (admin, board, owner). They are gitignored and contain session cookies, so never print or commit them.

### Test data hygiene

Data created by e2e runs stays in `.data/store.json`. Make test-created records identifiable so `scripts/clean-test-data.mjs` can remove them:
- assemblies titled `E2E ...`
- memberships for emails starting `e2e-`
- receipts with notes starting `e2e`
- occurrence ids that are non-numeric (seed ids are `"1"`..`"8"`)

If a new test creates a new kind of record, extend the script with a matching rule. Cleanup:

```bash
pnpm clean:test-data            # dry run
pnpm clean:test-data --apply    # stop the dev server first; writes a backup
```

## Workflow

```
- [ ] 1. Pick unit vs e2e per the table
- [ ] 2. Write the test; confirm it fails against the old behavior when fixing a bug
- [ ] 3. pnpm test (and pnpm test:e2e for flow changes; use --headed or --ui to debug)
- [ ] 4. pnpm clean:test-data and review the dry run
```

If an e2e test fails, look at `test-results/` (screenshot, video, trace) before changing code or the test.
