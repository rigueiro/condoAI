---
name: pre-commit-checks
description: Runs and interprets CondoAI's verification suite (eslint with React Compiler rules, tsc, vitest, Playwright, production build) and fixes common failures. Use before committing, before opening a PR or deploying, or when lint, type, test, or build errors appear.
---

# Pre-commit checks

Package manager is **pnpm**. Run from the repo root.

## Steps

```
- [ ] 1. pnpm lint
- [ ] 2. pnpm exec tsc --noEmit
- [ ] 3. pnpm test
- [ ] 4. i18n parity (if messages changed): see the i18n-sync skill
- [ ] 5. pnpm test:e2e (if flows, auth, routing, or labels changed)
- [ ] 6. pnpm build (before deploys, or when touching config, middleware, or server/client boundaries)
- [ ] 7. pnpm clean:test-data (dry run) if e2e created records
```

Run 1-3 in parallel; they're independent. Fix problems in the order lint -> types -> tests, then re-run everything that failed.

## What failures usually mean

**Lint: React Compiler / react-hooks rules** (from `eslint-config-next`; these have needed fixing in several past commits)
- `set-state-in-effect`: don't call `setState` synchronously in `useEffect`. Derive the value during render, or reset state during render behind a guard (see the `loadedKey` reset in `occurrences-provider.tsx`).
- `refs`: don't read or write `ref.current` during render. Move it into an effect or handler.
- `purity`: no `Date.now()`, `Math.random()`, or `crypto.randomUUID()` during render. Compute once in a handler, `useState` initializer, or effect.
- `preserve-manual-memoization`: dependency arrays in `useMemo`/`useCallback` must match what the callback uses.
- Don't silence these with `eslint-disable` unless the pattern is genuinely required, and add a comment saying why.

**Types**
- `src/lib/server/store.ts` `StoreDocument` changes need default and migration handling, or old `.data/store.json` files break.
- Unknown error codes: add them to `ERROR_STATUS` in `src/lib/server/http.ts`.

**Vitest**
- Only `src/**/*.{test,spec}.{ts,tsx}` run. Tests under `tests/e2e` are Playwright's, not Vitest's.

**Playwright**
- Specs run single-worker against a shared store. If a spec fails after a previous failed run, stale `e2e-`/`E2E` records may be the cause; run `pnpm clean:test-data`, stop the dev server before `--apply`.
- Failures leave screenshots, video, and traces in `test-results/`. Look there first.
- Text assertions are in Portuguese by default; a translation change breaks them.

**Build**
- `next build --turbopack`. This Next version (16.x) has breaking changes; for any config or API error, read the matching guide in `node_modules/next/dist/docs/` before changing code, as `AGENTS.md` requires.
- `fs`-using server modules (`src/lib/server/*`) must not be imported from `"use client"` files.

## Commit hygiene

- Don't commit `.env*` (only `.env.example`), `.data/`, `test-results/`, `tests/e2e/.auth/`, or `*.tsbuildinfo`; all are gitignored. If `git status` shows one, stop and check.
- If you add an env var, add it to `.env.example` too.
- Commit messages in this repo are imperative, sentence-case, and describe the behavior ("Show a loading state on owner detail instead of flashing 'Owner not found'"). No conventional-commit prefixes.
