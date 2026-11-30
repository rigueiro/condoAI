---
name: role-permissions-check
description: Audits CondoAI changes for access control: manager roles, portal memberships, API route guards, nav visibility, and middleware. Use when adding or changing an API route, nav link, button, or action, or when the user asks about roles, permissions, access, who can see or do something.
---

# Role and permission check

There are two independent permission systems, plus middleware. A change is only correct if all relevant layers agree.

| Layer | File | Decides |
|-------|------|---------|
| Middleware | `src/middleware.ts` | Only "has session cookie or not" for page routes (public: `/`, login, signup, forgot/reset-password, help). It does **no** role checks. Matcher excludes `/api`. |
| Manager ACL | `src/lib/team/permissions.ts` (`ManagerAction`, `canManager`) | What `owner` / `admin` / `manager` / `staff` / `viewer` can do |
| Server guard | `requireManagerAccess(action)` in `src/lib/server/manager-access.ts` | Enforces the ACL in API routes |
| Portal ACL | `src/lib/memberships/permissions.ts` (`PortalAction`, `canPortal`) | What a condo member (board, resident, tenant, staff) can do |
| Portal links | `src/lib/navigation/portal-links.ts` | Which portal tabs exist for a membership (shared by the tab bar and the command palette) |
| Manager nav | `permission` field in `MANAGER_NAV`, `src/lib/navigation/config.ts` | Which manager links are visible |

Role matrix (manager side), from `permissions.ts`:
- `viewer`: all reads only
- `staff`: reads + `writeOccurrences`, `writeOperations`, `writeAnnouncements`
- `manager`: reads + `MANAGER_WRITE` (portfolio, collections, payments, certificates, occurrences, assemblies, operations, announcements, legal, ownership transfer)
- `admin` and `owner`: everything, including `writeOrganization`, `writeFinance`, `writeCompliance`, `manageTeam`, `managePortalAccess`

## Audit checklist

Run through it for every changed route, link, or action:

```
- [ ] API route calls requireManagerAccess("<action>") (or requireSessionEmail + membership check for /api/portal/*) BEFORE reading the body or touching the store
- [ ] GET uses a read* action; every mutation uses a write*/manage* action, never a read action
- [ ] Data is keyed by workspaceEmail from the guard, not the raw session email
- [ ] New ManagerAction added to the union AND granted to the right role lists
- [ ] Nav item has a `permission` matching the page's primary read action
- [ ] UI hides or disables write controls when `can(...)` is false; the server remains the source of truth
- [ ] Portal route verifies the caller's membership for the requested condominiumId (members only see the host's data for their own condo)
- [ ] Portal link added in portal-links.ts (not just in the tab bar or palette), with `needsOwner` if it needs an extract
- [ ] Owners (residents/tenants) can comment only on their own occurrences (`canPortalComment`)
- [ ] Error path: forbidden -> 403 via the `forbidden` code, not 400 or 500
- [ ] Any `'use server'` action calls requireManagerAccess(...) first
```

## How to find gaps

```bash
# API routes with no guard at all (note: --files-without-match; rg's -L means "follow symlinks")
rg --files-without-match "requireManagerAccess|requireSessionEmail|requireWorkspace|readSessionId|getSessionFromStore" src/app/api -g 'route.ts'

# Which action each route enforces
rg -n 'requireManagerAccess\("' src/app/api

# Server actions are public POST endpoints too; each one needs its own guard
rg -l "use server" src

# Routes using only a session check (should be portal or self-service routes)
rg -l "requireSessionEmail" src/app/api
```

With the pattern above, the routes that remain are expected to be the public ones: `auth/login`, `auth/signup`, `auth/forgot-password`, `playground`, and `playground/enter`. Anything else showing up is a finding, unless it's a new public or token-based route that does its own check (confirm in the code).

At the time of writing, every manager data route uses `requireManagerAccess`, and every `/api/portal/*` route uses `requireSessionEmail` (membership is checked in `src/lib/server/memberships.ts`).

## Patterns that look like gaps but aren't

- `compliance` and `portfolio` `PATCH` call `requireManagerAccess()` with no action, then look the body's `action` up in a `PATCH_PERMISSION` map and throw `forbidden` for unmapped actions. This is the multi-action pattern; verify every `case` in the switch has a map entry.
- `/api/portal/*` routes call `requireSessionEmail()` only; the real check is inside `src/lib/server/memberships.ts` (`requireMembership` + `canPortal`). Audit that file, not the route.

## Known risks to keep in mind

- Condominium ids are client-supplied, and `requireMembership` finds a membership by `condominiumId` alone across all hosts. `assertCondominiumIdAvailable` in `src/lib/server/portfolio.ts` (backed by `isCondominiumIdTaken`) now rejects an id already used by another workspace or by the demo fixtures (`condominiumIdTaken`, 409). Keep calling it from any new code path that stores a client-supplied condominium id. Legacy data created before the guard could still hold duplicates.
- `activateAndList` turns any `invited` membership into `active` on the member's first portal call. An accept step would not help on its own: accounts are not email-verified (signup never confirms the address), so whoever signs up first with an invited email gets the access. The real fix is email verification at signup; do that before adding accept flows.
- Page access is enforced by `RouteAccessGuard` (mounted in `src/app/[locale]/layout.tsx`, logic in `src/lib/navigation/route-access.ts`). It reads the same `MANAGER_NAV` entries as the sidebar, so a new manager page only needs its nav entry (with a `permission`) to be covered: portal-only users are redirected to `/portal`, roles lacking the read permission to `/dashboard`. Pages outside `MANAGER_NAV` (account, profile, help) are intentionally not guarded. The API remains the real enforcement point.

## Manual verification

1. Log in as a role without the permission (saved sessions in `tests/e2e/.auth/` cover admin, board, owner; don't print or commit them).
2. Confirm the nav link is hidden.
3. Call the API directly and confirm a 403: `curl -i -b "condoai.session=<id>" -X PATCH localhost:3000/api/<route> -d '{"action":"..."}'`.
4. Add or update a unit test for permission helpers (`portal-links.test.ts` is the pattern) and, for flows, an e2e test under `tests/e2e`.

## Report format

List findings as `file:line - problem - suggested fix`, grouped as **Blocking** (missing or wrong server guard, cross-condo data leak), **Should fix** (UI shows controls the server rejects), and **Nit**.
