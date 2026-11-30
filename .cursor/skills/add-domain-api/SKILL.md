---
name: add-domain-api
description: Adds or extends a CondoAI domain backed by the JSON store: API route, server store module, client provider, and permissions. Use when creating or changing anything under src/app/api, src/lib/server, a src/lib/<domain> provider, or a new ManagerAction permission.
---

# Add or extend a domain API

Each domain (occurrences, works, finance, ...) has four layers. `occurrences` is the reference implementation; read it before writing a new one.

| Layer | Path | Reference |
|-------|------|-----------|
| Types + empty state | `src/lib/<domain>/types.ts` | `src/lib/occurrences/types.ts` |
| Pure reducers (shared by client and server) | `src/lib/<domain>/storage.ts` | `src/lib/occurrences/storage.ts` |
| Server store access | `src/lib/server/<domain>.ts` | `src/lib/server/occurrences.ts` |
| API route | `src/app/api/<domain>/route.ts` | `src/app/api/occurrences/route.ts` |
| Client provider + hook | `src/lib/<domain>/<domain>-provider.tsx`, `index.ts` | `src/lib/occurrences/` |

## Checklist

```
- [ ] 1. Types and EMPTY_<DOMAIN> state in src/lib/<domain>/types.ts
- [ ] 2. Pure mutation helpers in storage.ts (no I/O) + unit tests
- [ ] 3. Add `<domain>: Record<string, <Domain>State>` to StoreDocument in src/lib/server/store.ts (and its default/migration so old .data/store.json files still load)
- [ ] 4. Server module: load/normalize, mutate via a single read -> mutate -> write
- [ ] 5. Permission(s) in src/lib/team/permissions.ts, granted per role
- [ ] 6. Route handler wrapped in apiRoute()
- [ ] 7. Provider with demand gate, exported through index.ts
- [ ] 8. Mount the provider in src/app/[locale]/layout.tsx
- [ ] 9. New error codes added to ERROR_STATUS in src/lib/server/http.ts
```

## Rules

**Routes**
- Export `GET`/`PATCH` as `apiRoute(async function ...)`, which loads the playground store and handles errors.
- Check access first: `const { workspaceEmail } = await requireManagerAccess("readX" | "writeX")`. Reads use `readX`, mutations use `writeX`. Never skip this.
- Mutations are `PATCH` with a body `{ action, ... }` and a `switch (body.action)`. Unknown or malformed input returns `jsonError("badRequest")`. Every success returns `jsonOk({ state })` with the full new state.
- Catch with `handleRouteError(err)`. Business-rule failures are `throw new Error("<code>")`. Add each new code to `ERROR_STATUS` in `src/lib/server/http.ts`; unmapped codes silently become 400.
- Error codes are camelCase strings that the UI translates. Don't return human text.

**Server module**
- Key data by `email.trim().toLowerCase()` of the workspace email, never the session email, so team members share the owner's workspace.
- Demo account (`isDemoEmail`) gets in-memory fixtures from `src/lib/server/demo.ts` until a mutation persists them.
- Normalize on read (`Array.isArray(...) ? ... : []`) so older stored documents don't crash.
- Generate ids with `crypto.randomUUID()` on the server.

**Permissions**
- Add the new action to the `ManagerAction` union, then to the role lists (`ALL_READ`, `MANAGER_WRITE`, `STAFF_WRITE`, `ADMIN_WRITE`). If a nav entry should be gated by it, set it as the `permission` on that item in `src/lib/navigation/config.ts`.

**Provider**
- Follow `occurrences-provider.tsx`: `useDemandGate` so data only loads when a component calls the hook, `useDemand(ctx?.demand)` inside the hook, `apiFetch` from `@/lib/api/client`, a `loadedKey` of `${email}:${refreshNonce}` to avoid duplicate loads, reset on logout.
- The hook throws if used outside its provider.

## Verify

1. `pnpm lint` (React Compiler rules are enforced; no setState in effects without a guard, no ref reads in render)
2. `pnpm test`
3. `pnpm exec tsc --noEmit`
4. Hit the route as a role without permission and confirm a 403.
