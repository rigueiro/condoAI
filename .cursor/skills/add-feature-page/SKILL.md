---
name: add-feature-page
description: Creates a new manager page or portal page in CondoAI under src/app/[locale], with components, modals, navigation entry, command palette entry, translations, and loading/empty states. Use when adding a screen, tab, or modal, or when the user asks for a new page or section.
---

# Add a feature page

Reference implementation: `src/app/[locale]/occurrences/` (`page.tsx`, `types.ts`, `components/`).

## Layout of a manager page

```
src/app/[locale]/<feature>/
├── page.tsx              # "use client"; composes everything
├── types.ts              # row types + toRows()/matchesSearch() helpers
└── components/
    ├── <feature>-statistics.tsx
    ├── <feature>-filters.tsx
    ├── <feature>-table.tsx
    ├── bulk-operations.tsx
    └── new-<feature>-modal.tsx
```

`page.tsx` pattern: `useTranslations("<namespace>")`, data from the domain hook (`useOccurrences()`, `usePortfolio()`), `useMemo` for rows and filtered rows, `useCallback` for handlers, `Header` + `BreadcrumbNavigation` at the top. Keep filtering and row-mapping logic in `types.ts` so it can be unit-tested.

## Checklist

```
- [ ] 1. Domain API/provider exists (use the add-domain-api skill if not)
- [ ] 2. page.tsx + components, reusing src/components/ui/* (stat-card, status-badge, section-card, action-menu, button, input, select, toast)
- [ ] 3. Nav entry in src/lib/navigation/config.ts (MANAGER_NAV or PORTAL_LINKS) with the right `permission`
- [ ] 4. Translations in messages/en and messages/pt (use the i18n-sync skill)
- [ ] 5. Loading, empty, and error states
- [ ] 6. Responsive check: narrow screen, modal scroll, tab bar overflow
- [ ] 7. Lint, tsc, tests
```

## Rules

**Navigation**
- Manager pages go in `MANAGER_NAV` (top-level `link(...)` or inside a `group(...)`). The `labelKey` must exist in the nav translations, and the `icon` must be a lucide icon name that `src/components/icon` can resolve.
- Portal pages (`/portal/...`) go in `PORTAL_LINKS`. Portal navigation is one role-aware tab bar; do not add a second set of links in the header. Permission logic for portal links is shared in `src/lib/navigation/portal-links.ts`, so the tab bar and command palette stay in sync. Change it there, not per component.
- The command palette is built from the same nav config; no separate registration should be needed. Confirm the page shows up there.

**Data and honesty**
- Show real data. Don't ship hardcoded demo numbers; the demo account gets fixtures server-side.
- Loading must render a placeholder, not an empty state. A page that flashes "not found" or "no results" before data arrives is a bug (see the owner detail fix). Use `isReady` from the provider hook.
- Label units and legends precisely (for example "Overdue Payments" versus total balance).
- Don't add buttons for unimplemented actions. For email actions use `mailtoHref` from `src/lib/mailto.ts`.

**Modals and layout**
- Tall modals must scroll on small screens. Don't add redundant `bg-white` classes; theme tokens (`bg-primary-50`, `text-text-secondary`, ...) handle dark mode.
- Use theme tokens, not raw color classes.

**Destructive actions**
- Confirm with a translated message (see `occurrences.confirmDelete`) and report success or failure through `toast`.

## Verify

1. `pnpm lint && pnpm exec tsc --noEmit && pnpm test`
2. Open `/pt/<feature>` and `/en/<feature>` in the browser. Check light and dark themes and a ~375px viewport.
3. Log in as a role without the permission: the nav entry must be hidden, and direct navigation should not leak data (the API returns 403).
