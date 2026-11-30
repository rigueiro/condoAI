---
name: accessibility-review
description: Audits CondoAI UI for accessibility with a runnable axe-core scan of pages and modals plus keyboard checks for dialogs (role, focus in, Esc, focus back), and documents the project's patterns for labels, icon-only buttons, modals, and contrast in light and dark theme and in pt/en. Use after adding or changing a modal, form, table, icon button, or status colour, or when the user mentions accessibility, a11y, screen readers, keyboard navigation, focus, aria, or contrast.
---

# Accessibility review

## Run the scan

Dev server up (`pnpm dev`; check which port it chose), from the repo root:

```bash
PLAYWRIGHT_BROWSERS_PATH=$HOME/Library/Caches/ms-playwright \
  node .cursor/skills/accessibility-review/scripts/axe-scan.mjs --modals --base http://localhost:3000
```

Options: `--locale en`, `--dark`, `--routes finance,occurrences` (limit pages), omit `--modals` for a faster page-only run. It logs in as the demo manager and the portal owner (`admin123`, see `src/lib/auth/constants.ts`).

It reports two things:

- **axe violations** (WCAG 2.0/2.1 A and AA) for every page and every opened modal, grouped by rule with example selectors.
- **Dialog keyboard checks**, which axe cannot do: `role="dialog"`, `aria-modal`, an accessible name, focus moving inside on open, Esc closing, focus returning to the trigger.

If the script says axe-core is missing, run `pnpm add -D axe-core` (it normally resolves through `eslint-plugin-jsx-a11y`).

After a fix, re-run with `--routes` for the affected page and confirm the rule disappears. Never claim a fix from reading code alone. Run `pnpm lint` too: `eslint-config-next` includes a subset of `jsx-a11y` rules.

## Project patterns

**Icon-only buttons** (close X, edit, delete, row actions) need `aria-label` with a translated string. Add the key to `messages/en` and `messages/pt` (see the `i18n-sync` skill). `title` alone is not enough.

```tsx
<button type="button" onClick={onClose} aria-label={t("close")}>
  <Icon name="X" size={20} />
</button>
```

**Form fields**: every `input`, `textarea` and `Select` (`src/components/ui/select.tsx`) needs a programmatic name. Pair `<label htmlFor={id}>` with `id={id}` (use `useId()` for repeated forms), or pass `aria-label`. A visible label next to the field is not enough without `htmlFor`. A placeholder is not a label.

**Modals**: most are hand-rolled `fixed inset-0` overlays. Each one needs:

- `role="dialog"`, `aria-modal="true"`, and `aria-labelledby` pointing at the title's `id`
- `useOverlayLock(open, onClose)` from `src/hooks/use-overlay-lock.ts` for Esc and body scroll lock (it does not move focus)
- focus moved into the dialog on open (`autoFocus` on the first field, or a ref on the dialog with `tabIndex={-1}`) and returned to the trigger on close
- a labelled close button

`src/components/ui/command-palette.tsx` and `src/components/ui/mobile-navigation-drawer.tsx` are the references for overlays that already handle part of this. If you are about to add the same fix to a third modal, extract a shared `Modal` primitive instead of copying it again.

**Status and colour**: use `StatusBadge` with a text label; colour is never the only signal. Charts and bars must also expose the value as text or a `title`/`aria-label`.

**Contrast**: check both themes. Use theme tokens (`text-text-secondary`, `bg-primary-50`), not raw palette colours, and treat axe `color-contrast` hits as real: re-check with `--dark` when the element sits on a tinted background.

**Language**: `<html lang>` follows the locale already. Translated `aria-label`s must exist in both locales, or screen reader users get the wrong language.

## Manual checks axe misses

```
- [ ] Tab through the page: order follows the visual layout, nothing is skipped, focus ring always visible
- [ ] Open a modal with the keyboard, Tab and Shift+Tab never reach the page behind it
- [ ] Menus and dropdowns: open with Enter or Space, arrow keys or Tab work, Esc closes and returns focus
- [ ] Toasts and inline errors are announced (`role="status"` or `role="alert"`), as in `src/components/ui/toast.tsx`
- [ ] Validation errors are tied to their field (`aria-describedby`, `aria-invalid`), not only coloured red
- [ ] Zoom to 200% and a 375px viewport: no clipped or overlapping content (see `responsive-ui-review`)
- [ ] `prefers-reduced-motion` is respected for any new animation (`src/app/globals.css`)
```

## Reporting

Give counts per axe rule, which pages and modals were affected, what you fixed, and what you left. List findings by impact (critical, serious, moderate). Say plainly which checks were automated and which were manual.
