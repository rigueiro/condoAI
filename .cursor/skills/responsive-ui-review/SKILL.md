---
name: responsive-ui-review
description: Visually verifies CondoAI UI changes in the Cursor browser across locales (pt/en), light/dark theme, and mobile widths, checking modals, tab bars, tables, charts, and loading states. Use after changing layout, styling, modals, navigation, dashboard, or when the user reports a visual or mobile bug.
---

# Responsive UI review

Use the `cursor-ide-browser` tools. Follow its workflow: `browser_tabs` list -> `browser_navigate` -> `browser_lock` -> interact -> `browser_lock` unlock.

## Setup

1. Dev server: `pnpm dev` (http://localhost:3000). Reuse a running one.
2. Log in at `/pt/login` as the demo manager (`admin@condoai.pt` / `admin123`, from `src/lib/auth/constants.ts`). Portal views need a board or owner membership login.
3. All URLs carry a locale prefix: `/pt/...` (default) and `/en/...`.

## Viewports

Emulate with `browser_cdp` `Emulation.setDeviceMetricsOverride`, and clear it with `Emulation.clearDeviceMetricsOverride` when done:

| Name | Width x height |
|------|----------------|
| Phone | 375 x 667 |
| Small tablet | 768 x 1024 |
| Desktop | 1280 x 800 |

## Checklist per changed page

```
- [ ] Phone: no horizontal page scroll; header and mobile drawer work (aria "Abrir menu móvel")
- [ ] Phone: the portal tab bar keeps the active tab in view
- [ ] Phone: modals fit the viewport and their content scrolls; the action buttons stay reachable
- [ ] Tables: scroll inside their container or collapse; no clipped columns
- [ ] Dashboard charts (recharts): axis labels readable, 12-month trend not overlapping, legend and units labelled honestly
- [ ] Loading: placeholders appear first, with no "not found" or empty-state flash before data arrives
- [ ] Empty state: shows a helpful message and a call to action
- [ ] Dark theme: no leftover hard-coded `bg-white` / `text-black`; contrast OK
- [ ] EN locale: longer strings don't break layout; PT strings (usually longer) don't either
- [ ] Focus: modal opens and closes with the keyboard (Esc), and tab order is sensible
```

Toggle the theme through the UI (the user profile dropdown); the theme code is in `src/lib/theme/`.

## Workflow

1. `browser_navigate` to the page, `browser_snapshot` for structure, `browser_take_screenshot` for the visual state.
2. Repeat for each viewport x theme x locale that the change could affect. You don't need the full matrix for a small tweak; pick the combinations at risk (usually phone + dark + PT).
3. For overflow, probe with `Runtime.evaluate`: `document.documentElement.scrollWidth > document.documentElement.clientWidth`.
4. Fix, reload, re-screenshot. Don't claim it's fixed without a new screenshot.

## Styling rules in this codebase

- Tailwind v4 with theme tokens (`bg-primary-50`, `text-text-secondary`, `border-primary-100`); see `NAV_LINK_ACTIVE` in `src/lib/navigation/config.ts`. Don't use raw palette colors where a token exists.
- Reuse `src/components/ui/*` (`stat-card`, `status-badge`, `section-card`, `action-menu`) over new one-off markup.
- Tall modals must be scrollable on small screens (`max-h` plus `overflow-y-auto` on the body).

## Report

Give a short list of what was checked (page, viewport, theme, locale), what was found, and what was changed, with screenshots for any issue.
