#!/usr/bin/env node
/**
 * Remove records created by e2e/test runs from the local JSON store
 * (`.data/store.json`, gitignored).
 *
 *   pnpm clean:test-data           dry run: lists what would be removed
 *   pnpm clean:test-data --apply   writes the cleaned store (backup first)
 *
 * Stop the dev server before applying, or it may overwrite the result.
 *
 * What counts as test-made:
 *   - occurrences whose id is not numeric (seed occurrences use ids "1".."8")
 *   - assemblies titled "E2E ..."
 *   - memberships for "e2e-...@..." emails
 *   - quotas with ids "pay-..." (ad-hoc payments) or "run-..." (monthly run),
 *     their receipts and payment details
 *   - receipts whose notes start with "e2e"
 */
import fs from "node:fs";
import path from "node:path";

const apply = process.argv.includes("--apply");
const file = path.resolve(process.cwd(), ".data/store.json");

if (!fs.existsSync(file)) {
  console.error(`No store found at ${file}`);
  process.exit(1);
}

const store = JSON.parse(fs.readFileSync(file, "utf8"));
const report = [];

function prune(list, isTest, label, describe) {
  const kept = [];
  const dropped = [];
  for (const item of list) (isTest(item) ? dropped : kept).push(item);
  if (dropped.length > 0) {
    report.push(`${label}: remove ${dropped.length} (${dropped.map(describe).join(", ")})`);
  }
  return kept;
}

const startsWithE2e = (value) => String(value ?? "").toLowerCase().startsWith("e2e");
const isTestQuota = (quota) => /^(pay|run)-/.test(String(quota.id));

for (const [host, data] of Object.entries(store.occurrences ?? {})) {
  data.occurrences = prune(
    data.occurrences,
    (o) => !/^\d+$/.test(String(o.id)),
    `occurrences[${host}]`,
    (o) => o.title,
  );
}

for (const [host, data] of Object.entries(store.assemblies ?? {})) {
  data.assemblies = prune(
    data.assemblies,
    (a) => String(a.title ?? "").startsWith("E2E"),
    `assemblies[${host}]`,
    (a) => a.title,
  );
}

for (const [host, data] of Object.entries(store.membershipsByHost ?? {})) {
  const isObject = !Array.isArray(data);
  const list = isObject ? data.memberships : data;
  const next = prune(
    list,
    (m) => String(m.memberEmail ?? "").startsWith("e2e-"),
    `memberships[${host}]`,
    (m) => m.memberEmail,
  );
  if (isObject) data.memberships = next;
  else store.membershipsByHost[host] = next;
}

for (const [host, data] of Object.entries(store.collections ?? {})) {
  const testQuotaIds = new Set(data.quotas.filter(isTestQuota).map((q) => q.id));
  data.quotas = prune(data.quotas, isTestQuota, `quotas[${host}]`, (q) => q.id);
  data.receipts = prune(
    data.receipts,
    (r) => startsWithE2e(r.notes) || testQuotaIds.has(r.quotaId),
    `receipts[${host}]`,
    (r) => r.number,
  );
  const details = data.details ?? {};
  const stale = Object.keys(details).filter(
    (key) => testQuotaIds.has(key) || startsWithE2e(details[key]?.notes),
  );
  for (const key of stale) delete details[key];
  if (stale.length > 0) report.push(`details[${host}]: remove ${stale.length}`);
}

if (report.length === 0) {
  console.log("Nothing to clean.");
  process.exit(0);
}
console.log(report.join("\n"));

if (!apply) {
  console.log("\nDry run. Re-run with --apply to write the changes.");
  process.exit(0);
}

const backup = file.replace("store.json", `store.backup-${Date.now()}.json`);
fs.copyFileSync(file, backup);
fs.writeFileSync(file, JSON.stringify(store));
console.log(`\nApplied. Backup: ${backup}`);
