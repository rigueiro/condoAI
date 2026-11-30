#!/usr/bin/env node
/**
 * Accessibility scan for CondoAI: axe-core on pages and opened modals, plus the
 * keyboard checks axe cannot do (dialog role, focus in, Esc closes, focus back).
 *
 * Run from the repo root with the dev server up:
 *   PLAYWRIGHT_BROWSERS_PATH=$HOME/Library/Caches/ms-playwright \
 *   node .cursor/skills/accessibility-review/scripts/axe-scan.mjs [--locale pt] [--modals] [--dark] [--routes finance,occurrences]
 *
 * axe-core comes from node_modules (a dependency of eslint-plugin-jsx-a11y); no extra install.
 */
import { createRequire } from "node:module";
import fs from "node:fs";

const require = createRequire(`${process.cwd()}/package.json`);
const playwright = await import(require.resolve("@playwright/test"));
const chromium = playwright.chromium ?? playwright.default.chromium;

function loadAxe() {
  try {
    // pnpm does not hoist axe-core, so resolve it from the lint plugin that depends on it.
    const plugin = fs.realpathSync(require.resolve("eslint-plugin-jsx-a11y"));
    return fs.readFileSync(require.resolve("axe-core/axe.min.js", { paths: [plugin] }), "utf8");
  } catch {
    try {
      return fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
    } catch {
      console.error("axe-core not found. Run: pnpm add -D axe-core");
      process.exit(1);
    }
  }
}
const axeSource = loadAxe();

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};

const BASE = opt("base", "http://localhost:3000");
const LOCALE = opt("locale", "pt");
const WITH_MODALS = flag("modals");
const DARK = flag("dark");
const ONLY = opt("routes", "")?.split(",").filter(Boolean);

const MANAGER_ROUTES = [
  "dashboard", "properties-management", "owners-management", "payment-tracking",
  "finance", "occurrences", "works", "operations", "announcements", "assemblies",
  "compliance", "documents", "reports-analytics", "profile", "account",
];
const PORTAL_ROUTES = ["portal", "portal/extract", "portal/documents", "portal/occurrences", "portal/announcements", "portal/budget"];

// Buttons that open a form/dialog without changing data.
const SAFE_OPEN = /^(adicionar|add|novo|nova|new|emitir|issue|registar|record|importar|import|convidar|invite|criar|create|reportar|report|editar|edit|lançar|convocar|transferir|transfer|filtros|filters)/i;
const DANGER = /(eliminar|remover|apagar|delete|remove|sair|logout|exportar|export|descarregar|download|enviar|marcar|aprovar|guardar|save|confirmar)/i;

const violations = new Map(); // rule id -> { impact, help, nodes: Map<selector, Set<page>> }
const keyboard = []; // { page, modal, issues[] }

async function runAxe(page, label, context) {
  await page.evaluate(axeSource);
  const result = await page.evaluate(
    (ctx) =>
      axe.run(ctx ?? document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] } }),
    context ?? null,
  );
  for (const v of result.violations) {
    const entry = violations.get(v.id) ?? { impact: v.impact, help: v.help, nodes: new Map() };
    for (const node of v.nodes) {
      const sel = node.target.join(" ");
      const pages = entry.nodes.get(sel) ?? new Set();
      pages.add(label);
      entry.nodes.set(sel, pages);
    }
    violations.set(v.id, entry);
  }
}

async function settle(page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500);
}

async function login(browser, email) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: DARK ? "dark" : "light" });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/${LOCALE}/login`);
  await page.locator("input[type=email], #email").first().fill(email);
  await page.locator("input[type=password]").first().fill("admin123");
  await page.locator("button[type=submit]").first().click();
  await page.waitForURL(/\/(dashboard|portal|onboarding)/, { timeout: 30000 });
  if (DARK) {
    await page.evaluate(() => document.documentElement.classList.add("dark"));
  }
  return { ctx, page };
}

async function modalPass(page, route) {
  const labels = await page.$$eval("button", (els) =>
    els
      .filter((e) => e.offsetParent !== null)
      .map((e) => (e.getAttribute("aria-label") || e.textContent || "").replace(/\s+/g, " ").trim())
      .filter(Boolean),
  );
  const openers = [...new Set(labels)].filter((l) => SAFE_OPEN.test(l) && !DANGER.test(l)).slice(0, 6);

  for (const label of openers) {
    await page.goto(`${BASE}/${LOCALE}/${route}`);
    await settle(page);
    const trigger = page.locator("button").filter({ hasText: label }).first();
    if (!(await trigger.isVisible().catch(() => false))) continue;
    const before = page.url();
    await trigger.focus();
    await trigger.click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(500);
    if (page.url() !== before) continue;

    const overlay = page.locator(".fixed.inset-0, [role=dialog]").first();
    if (!(await overlay.count())) continue;

    const issues = [];
    const info = await page.evaluate(() => {
      const el = document.querySelector("[role=dialog], .fixed.inset-0");
      const dialog = el?.matches("[role=dialog]") ? el : el?.querySelector("[role=dialog]");
      return {
        hasRole: Boolean(dialog),
        modal: dialog?.getAttribute("aria-modal") === "true",
        named: Boolean(dialog?.getAttribute("aria-label") || dialog?.getAttribute("aria-labelledby")),
        focusInside: Boolean(el?.contains(document.activeElement)),
      };
    });
    if (!info.hasRole) issues.push("no role=dialog");
    else {
      if (!info.modal) issues.push("missing aria-modal=true");
      if (!info.named) issues.push("dialog has no accessible name (aria-label/aria-labelledby)");
    }
    if (!info.focusInside) issues.push("focus did not move into the dialog on open");

    await runAxe(page, `${route} [modal: ${label}]`, ".fixed.inset-0, [role=dialog]");

    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    if (await page.locator(".fixed.inset-0, [role=dialog]").count()) issues.push("Esc does not close it");
    else {
      const restored = await page.evaluate(() => document.activeElement?.tagName !== "BODY");
      if (!restored) issues.push("focus not returned to the trigger after closing");
    }
    keyboard.push({ page: route, modal: label, issues });
  }
}

const browser = await chromium.launch();
const sessions = [
  { email: "admin@condoai.pt", routes: MANAGER_ROUTES },
  { email: "owner@condoai.pt", routes: PORTAL_ROUTES },
];

for (const { email, routes } of sessions) {
  const { ctx, page } = await login(browser, email);
  console.log(`scanning as ${email} (${LOCALE}${DARK ? ", dark" : ""})`);
  for (const route of routes) {
    if (ONLY.length && !ONLY.includes(route)) continue;
    await page.goto(`${BASE}/${LOCALE}/${route}`);
    await settle(page);
    await runAxe(page, route);
    if (WITH_MODALS) await modalPass(page, route);
  }
  await ctx.close();
}
await browser.close();

const order = { critical: 0, serious: 1, moderate: 2, minor: 3 };
console.log("\n=== axe violations (WCAG 2.0/2.1 A + AA) ===");
if (violations.size === 0) console.log("none");
for (const [id, v] of [...violations].sort((a, b) => order[a[1].impact] - order[b[1].impact])) {
  const nodes = [...v.nodes];
  console.log(`\n[${v.impact}] ${id}: ${v.help}  (${nodes.length} element(s))`);
  for (const [sel, pages] of nodes.slice(0, 4)) console.log(`   ${sel.slice(0, 110)}   <- ${[...pages].slice(0, 2).join(", ")}`);
  if (nodes.length > 4) console.log(`   ... +${nodes.length - 4} more`);
}

if (WITH_MODALS) {
  console.log("\n=== dialog keyboard checks ===");
  const bad = keyboard.filter((k) => k.issues.length);
  console.log(`${keyboard.length} dialogs opened, ${bad.length} with problems`);
  for (const k of bad) console.log(`  ${k.page} -> "${k.modal}": ${k.issues.join("; ")}`);
}
