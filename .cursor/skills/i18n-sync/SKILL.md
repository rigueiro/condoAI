---
name: i18n-sync
description: Keeps CondoAI translations consistent between messages/en and messages/pt, registers new message namespaces, and finds hardcoded or untranslated UI strings. Use whenever UI text is added or changed, a messages/*.json file is edited, or the user mentions translations, locales, Portuguese, or i18n.
---

# i18n sync

The app uses `next-intl` with locales `en` and `pt` (default `pt`, prefix always). Messages live in `messages/<locale>/<file>.json`, one file per feature.

## Rules

1. Every key exists in **both** `messages/en/<file>.json` and `messages/pt/<file>.json`, with the same structure and key order.
2. No hardcoded user-facing strings in components. Use `useTranslations("<namespace>")` (client) or `getTranslations` (server).
3. English files contain English only. A past bug left Portuguese terms in English board, portal and assembly messages. Check `en` for Portuguese words (`Fração`, `Condómino`, `Assembleia`, `Quota`, `Ocorrência`, ...).
4. Portuguese is European Portuguese (pt-PT): "Utilizador", "Senha"/"Palavra-passe" as already used in `login.json`, not Brazilian variants. Copy terminology from existing pt files for consistency; check the same concept elsewhere with `rg` before inventing a new word.
5. Server error codes (`jsonError("duplicateLabel")`) are translated by the UI. When adding a code to `ERROR_STATUS` in `src/lib/server/http.ts`, add a message for it in both locales wherever the UI displays it.
6. Preserve ICU placeholders exactly (`{count}`, plural forms) in both languages.

## Stored codes must never render raw

Most "English in the Portuguese UI" bugs are not missing translations. They are stored English **codes or text** shown as-is (`Bank Transfer`, `maintenance`, `Property Manager`, `extraordinary`). Translate at display time; don't change what is stored. Use the shared helpers:

| Value | Helper | Messages |
|-------|--------|----------|
| Payment method (`Bank Transfer`, ...) | `usePaymentMethodLabel()` in `src/lib/collections/payment-methods.ts` | `paymentTracking.paymentMethods` |
| Expense / budget category (`cleaning`, ...) | `useExpenseCategoryLabel()` in `src/lib/finance/category-label.ts` | `common.expenseCategories` |
| Document subtitle (invoice category, assembly type) | `useDocumentSubtitle()` in `src/lib/documents/use-document-subtitle.ts` | reuses the two above + `assemblies.types` |
| User role label | `useUserRoleLabel()` in `src/lib/auth/use-user-role-label.ts` (uses `roleCode`, not the stored `role` string) | `common.userRoles` |
| Server-written ledger text (`Sale settlement`, ...) | `systemTextKey()` in `src/lib/collections/system-text.ts` | `currentAccount.system` |
| Common-area codes | `labelCommonAreas(areas, translate)` | `propertiesManagement.modal.commonAreasList` |
| Country names | `Intl.DisplayNames(locale, { type: "region" })` | none |
| Dates / weekdays / months | pass `useLocale()` to `toLocaleDateString` / `Intl.DateTimeFormat`; never a literal `"en-US"` | none |

When you add a new code that users can see, add a case to the matching helper and message file. Don't add another local `keyMap` in a component.

Demo data in `src/fixtures/*` and `src/lib/server/demo.ts` is shared by both locales and the default locale is Portuguese, so write free-text demo content (occurrence titles, vendor notes, announcements) in Portuguese. Fixtures only apply to a workspace that has no persisted state; an existing local `.data/store.json` keeps whatever text it saved earlier. Run `pnpm translate:demo-data` (dry run) and `--apply` to translate the known demo strings in an existing store; when you change demo text again, add the old -> new pair to `scripts/translate-demo-data.mjs`. The server caches the store in memory and never re-reads the file, so restart the dev server after applying; otherwise its next write puts the old text back (a `touch` is not enough, it needs a restart or a real edit to `src/lib/server/store.ts`).

## Finding leaks in the running app

Crawl the PT pages and list visible English instead of guessing. Log in as the demo manager (`admin@condoai.pt`) and the portal board member (`board@condoai.pt`), visit every route under `/pt/...` (plus one detail page each for owners, properties, occurrences, works, assemblies), read all text nodes and `placeholder` / `aria-label` / `title` attributes, and flag words from an English list. Use Playwright from a throwaway script outside the repo. If browsers aren't found, point `PLAYWRIGHT_BROWSERS_PATH` at `~/Library/Caches/ms-playwright`. Modals only appear after interaction, so also grep for hardcoded strings in them.

## New namespace

Namespaces are registered by hand in `src/i18n/request.ts` in **two** places: the `messageNamespaces` array and the `messageFiles` map (namespace camelCase -> file kebab-case, e.g. `ownersManagement` -> `owners-management`). Create both locale files and add both entries, or the namespace silently won't load.

## Workflow

```
- [ ] 1. List the strings added or changed in the diff
- [ ] 2. Add or update keys in en, then pt (same structure)
- [ ] 3. Register new namespaces in src/i18n/request.ts
- [ ] 4. Run the parity check below
- [ ] 5. Look at the page in /en and /pt
```

### Parity check

Run from the repo root; it prints keys missing on either side and exits non-zero on drift:

```bash
node -e '
const fs=require("fs"),p=require("path");
const flat=(o,pre="")=>Object.entries(o).flatMap(([k,v])=>v&&typeof v==="object"?flat(v,pre+k+"."):[pre+k]);
let bad=0;
for(const f of fs.readdirSync("messages/en")){
  const a=new Set(flat(JSON.parse(fs.readFileSync(p.join("messages/en",f)))));
  const pp=p.join("messages/pt",f);
  if(!fs.existsSync(pp)){console.log("missing pt file:",f);bad=1;continue}
  const b=new Set(flat(JSON.parse(fs.readFileSync(pp))));
  for(const k of a) if(!b.has(k)){console.log(f,"missing in pt:",k);bad=1}
  for(const k of b) if(!a.has(k)){console.log(f,"missing in en:",k);bad=1}
}
for(const f of fs.readdirSync("messages/pt")) if(!fs.existsSync(p.join("messages/en",f))){console.log("missing en file:",f);bad=1}
process.exit(bad)'
```

### Finding hardcoded strings

```bash
rg -n '>\s*[A-Za-zÀ-ú][^<>{}]{3,}\s*<' "src/app" "src/components" -g '*.tsx'
rg -n '(placeholder|title|aria-label|label)="[A-Za-zÀ-ú]' src -g '*.tsx'
```

Ignore brand names (`CondoAI`), technical values, and test fixtures.

## E2E tests

Playwright specs match on visible text and the default locale is `pt`. When you change a translation, grep `tests/e2e` for the old text and update the assertion.
