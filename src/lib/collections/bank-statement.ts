import type { Owner } from "@/types";
import type { Portfolio } from "@/lib/portfolio/types";
import { occupanciesForOwner } from "@/lib/portfolio/occupancy";
import { roundCurrency } from "@/lib/quota";
import {
  parseAmount,
  parseCsvText,
  parsePaymentDate,
} from "./payment-import";
import { fifoAllocations, isQuotaOpen, quotaRemaining } from "./receipt";
import type {
  AccountReceipt,
  AllocationInput,
  CollectionsState,
  RecordPaymentInput,
} from "./types";

const AMOUNT_EPS = 0.005;

export type BankTxn = {
  id: string;
  date: string;
  amount: number;
  description: string;
  counterpartyIban?: string | null;
  reference?: string | null;
  raw: string;
};

export type MatchConfidence = "strong" | "weak" | "none";

/** Stable reason codes from `matchBankTransactions` (also used as i18n keys). */
export const BANK_MATCH_REASON_KEYS = [
  "exactAmount+nameInDescription",
  "uniqueAmount",
  "exactQuotaAmount+nameInDescription",
  "ambiguousAmount",
  "descriptionOnly",
  "exactQuotaAmount",
  "alreadyImported",
] as const;

export type BankMatchReason = (typeof BANK_MATCH_REASON_KEYS)[number];

export type BankTxnMatch = {
  txn: BankTxn;
  confidence: MatchConfidence;
  ownerId?: string;
  allocations?: AllocationInput[];
  reason?: BankMatchReason | string;
};

/** Map a matcher reason to a next-intl key under bankStatementModal.reasons.* */
export function bankMatchReasonMessageKey(
  reason: string | undefined,
): string | null {
  switch (reason) {
    case "exactAmount+nameInDescription":
      return "exactAmountName";
    case "uniqueAmount":
      return "uniqueAmount";
    case "exactQuotaAmount+nameInDescription":
      return "exactQuotaAmountName";
    case "ambiguousAmount":
      return "ambiguousAmount";
    case "descriptionOnly":
      return "descriptionOnly";
    case "exactQuotaAmount":
      return "exactQuotaAmount";
    case "alreadyImported":
      return "alreadyImported";
    default:
      return null;
  }
}

export type BankCsvColumnMap = {
  date: number;
  amount: number;
  description: number;
  iban?: number | null;
  reference?: number | null;
};

export type BankStatementFormat = "mt940" | "camt053" | "csv";

export function detectBankStatementFormat(text: string): BankStatementFormat {
  const head = text.trimStart().slice(0, 400);
  const lower = head.toLowerCase();
  if (
    lower.includes("camt.053") ||
    lower.includes("bktocstmstmt") ||
    /<(?:\w+:)?bktocstmstmt\b/i.test(head)
  ) {
    return "camt053";
  }
  if (
    head.startsWith("{1:") ||
    head.includes(":20:") ||
    head.includes(":25:") ||
    head.includes(":61:")
  ) {
    return "mt940";
  }
  return "csv";
}

/** Strip XML namespace prefixes so tag matching stays version-agnostic. */
function stripXmlNamespaces(xml: string): string {
  return xml
    .replace(/\sxmlns(?::\w+)?="[^"]*"/g, "")
    .replace(/<\/?[A-Za-z_][\w.-]*:/g, (tag) =>
      tag.startsWith("</") ? "</" : "<",
    );
}

function xmlTagText(block: string, tag: string): string | null {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i");
  const match = block.match(re);
  return match ? match[1].trim() : null;
}

function xmlTagTexts(block: string, tag: string): string[] {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "gi");
  const out: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(block))) {
    const value = match[1].trim();
    if (value) out.push(value);
  }
  return out;
}

function camtDate(block: string, ...tags: string[]): string | null {
  for (const tag of tags) {
    const inner = xmlTagText(block, tag);
    if (!inner) continue;
    const dt = xmlTagText(inner, "Dt") ?? xmlTagText(inner, "DtTm") ?? inner;
    const iso = dt.slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  }
  return null;
}

/**
 * Parse CAMT.053 (ISO 20022 BkToCstmrStmt) credits into BankTxn rows.
 * Debits and reversals are ignored (collections only).
 */
export function parseCamt053(text: string): BankTxn[] {
  const xml = stripXmlNamespaces(text.replace(/\r\n/g, "\n").replace(/\r/g, "\n"));
  const entries = xml.match(/<Ntry\b[\s\S]*?<\/Ntry>/gi) ?? [];
  const txns: BankTxn[] = [];

  for (const rawEntry of entries) {
    const ind = (xmlTagText(rawEntry, "CdtDbtInd") ?? "").toUpperCase();
    if (ind !== "CRDT") continue;
    const reversal = (xmlTagText(rawEntry, "RvslInd") ?? "").toLowerCase();
    if (reversal === "true") continue;

    const amountRaw = xmlTagText(rawEntry, "Amt");
    if (!amountRaw) continue;
    const amount = parseAmount(amountRaw.replace(",", "."));
    if (!(amount > 0)) continue;

    const date =
      camtDate(rawEntry, "ValDt", "BookgDt") ??
      camtDate(rawEntry, "Dt") ??
      null;
    if (!date) continue;

    const reference =
      xmlTagText(rawEntry, "AcctSvcrRef") ??
      xmlTagText(rawEntry, "EndToEndId") ??
      xmlTagText(rawEntry, "NtryRef") ??
      xmlTagTexts(rawEntry, "Ref")[0] ??
      null;

    const debtorName = xmlTagText(
      xmlTagText(rawEntry, "Dbtr") ?? "",
      "Nm",
    );
    const unstructured = xmlTagTexts(rawEntry, "Ustrd");
    const descriptionParts = [
      debtorName,
      ...unstructured,
      reference && !unstructured.length ? reference : null,
    ].filter((part): part is string => Boolean(part && part.trim()));
    const description =
      descriptionParts.join(" · ").trim() || reference || "CAMT.053";

    const iban =
      xmlTagText(xmlTagText(rawEntry, "DbtrAcct") ?? "", "IBAN") ?? null;

    const id = bankTxnId({
      date,
      amount: roundCurrency(amount),
      description,
      reference,
    });
    txns.push({
      id,
      date,
      amount: roundCurrency(amount),
      description,
      counterpartyIban: iban,
      reference,
      raw: rawEntry.trim(),
    });
  }

  return txns;
}

function simpleHash(input: string): string {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) | 0;
  }
  return `txn-${(h >>> 0).toString(16)}`;
}

export function bankTxnId(input: {
  date: string;
  amount: number;
  description: string;
  reference?: string | null;
}): string {
  const key = [
    input.date,
    roundCurrency(input.amount).toFixed(2),
    (input.reference ?? "").trim(),
    input.description.trim().toLowerCase(),
  ].join("|");
  return simpleHash(key);
}

function yyMmDdToIso(yyMMdd: string, valueDate?: string): string | null {
  const raw = (valueDate && valueDate.length >= 6 ? valueDate : yyMMdd).slice(
    0,
    6,
  );
  if (!/^\d{6}$/.test(raw)) return null;
  const yy = Number(raw.slice(0, 2));
  const mm = raw.slice(2, 4);
  const dd = raw.slice(4, 6);
  const year = yy >= 70 ? 1900 + yy : 2000 + yy;
  return `${year}-${mm}-${dd}`;
}

/**
 * Parse MT940 credits (:61: … C …) with optional :86: narrative.
 * Debits are ignored (collections only).
 */
export function parseMt940(text: string): BankTxn[] {
  const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  // Split keeping tag boundaries
  const parts = normalized.split(/(?=:\d{2}[A-Z]?:)/);
  const txns: BankTxn[] = [];
  let pending: {
    date: string;
    amount: number;
    reference: string;
    raw: string;
  } | null = null;

  const flush = (description: string) => {
    if (!pending) return;
    const desc = description.trim() || pending.reference || "MT940";
    const id = bankTxnId({
      date: pending.date,
      amount: pending.amount,
      description: desc,
      reference: pending.reference,
    });
    txns.push({
      id,
      date: pending.date,
      amount: pending.amount,
      description: desc,
      reference: pending.reference || null,
      counterpartyIban: null,
      raw: pending.raw,
    });
    pending = null;
  };

  for (const part of parts) {
    if (part.startsWith(":61:")) {
      flush("");
      const body = part.slice(4).trim();
      // YYMMDD[YYMMDD]C/D[FundsCode]amount[N]reference
      const match = body.match(
        /^(\d{6})(\d{4})?([CD])([A-Z])?(\d+[.,]\d{0,2})(N[A-Z]{3})?([\s\S]*)$/i,
      );
      if (!match) continue;
      const credit = match[3].toUpperCase() === "C";
      if (!credit) {
        pending = null;
        continue;
      }
      const date = yyMmDdToIso(match[1], match[2] ? match[1] : match[1]);
      if (!date) continue;
      const amount = parseAmount(match[5].replace(",", "."));
      if (!(amount > 0)) continue;
      const reference = (match[7] ?? "").trim().split(/\n/)[0]?.trim() ?? "";
      pending = {
        date,
        amount: roundCurrency(amount),
        reference,
        raw: part.trim(),
      };
      continue;
    }
    if (part.startsWith(":86:") && pending) {
      const narrative = part
        .slice(4)
        .replace(/\n\/\//g, " ")
        .replace(/\n/g, " ")
        .trim();
      flush(narrative);
      continue;
    }
  }
  flush("");
  return txns;
}

function detectDelimiter(headerLine: string): "," | ";" {
  const commas = (headerLine.match(/,/g) ?? []).length;
  const semis = (headerLine.match(/;/g) ?? []).length;
  return semis > commas ? ";" : ",";
}

function splitDelimitedLine(line: string, delimiter: "," | ";"): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

export function parseBankCsvHeader(text: string): {
  delimiter: "," | ";";
  headers: string[];
  rows: string[][];
} {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) {
    return { delimiter: ",", headers: [], rows: [] };
  }
  const delimiter = detectDelimiter(lines[0]);
  const headers = splitDelimitedLine(lines[0], delimiter);
  const rows = lines.slice(1).map((line) => splitDelimitedLine(line, delimiter));
  return { delimiter, headers, rows };
}

/** Parse bank CSV using an explicit column map (credits only). */
export function parseBankCsv(
  text: string,
  map: BankCsvColumnMap,
): BankTxn[] {
  const { rows } = parseBankCsvHeader(text);
  const txns: BankTxn[] = [];

  for (const row of rows) {
    const dateRaw = row[map.date] ?? "";
    const amountRaw = row[map.amount] ?? "";
    const description = (row[map.description] ?? "").trim();
    const date = parsePaymentDate(dateRaw);
    let amount = parseAmount(amountRaw);
    if (!date || !Number.isFinite(amount) || amount === 0) continue;
    // Some exports use signed amounts; only keep credits
    if (amount < 0) continue;
    amount = roundCurrency(amount);
    const reference =
      map.reference != null ? (row[map.reference] ?? "").trim() || null : null;
    const iban =
      map.iban != null ? (row[map.iban] ?? "").trim() || null : null;
    const id = bankTxnId({
      date,
      amount,
      description: description || reference || "bank",
      reference,
    });
    txns.push({
      id,
      date,
      amount,
      description: description || reference || "Bank credit",
      counterpartyIban: iban,
      reference,
      raw: row.join("|"),
    });
  }
  return txns;
}

/** Guess a column map from common PT/EN bank CSV headers. */
export function guessBankCsvColumnMap(
  headers: string[],
): Partial<BankCsvColumnMap> {
  const norm = (s: string) =>
    s
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{M}/gu, "");
  const map: Partial<BankCsvColumnMap> = {};
  headers.forEach((header, index) => {
    const h = norm(header);
    if (
      map.date == null &&
      (h.includes("data") || h.includes("date") || h === "booking date")
    ) {
      map.date = index;
    } else if (
      map.amount == null &&
      (h.includes("montante") ||
        h.includes("valor") ||
        h.includes("amount") ||
        h === "credit" ||
        h.includes("importe"))
    ) {
      map.amount = index;
    } else if (
      map.description == null &&
      (h.includes("descr") ||
        h.includes("narrative") ||
        h.includes("lancamento") ||
        h.includes("lançamento") ||
        h.includes("memo") ||
        h.includes("details"))
    ) {
      map.description = index;
    } else if (
      map.iban == null &&
      (h.includes("iban") || h.includes("contraparte") || h.includes("counterparty"))
    ) {
      map.iban = index;
    } else if (
      map.reference == null &&
      (h.includes("ref") || h.includes("documento") || h.includes("id"))
    ) {
      map.reference = index;
    }
  });
  return map;
}

function normText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

function openOwnerAmounts(
  portfolio: Portfolio,
  state: CollectionsState,
): Map<string, { owner: Owner; remaining: number; unitLabels: string[] }> {
  const map = new Map<
    string,
    { owner: Owner; remaining: number; unitLabels: string[] }
  >();
  for (const owner of portfolio.owners) {
    const totalOpen = roundCurrency(
      state.quotas
        .filter((q) => q.ownerId === owner.id && isQuotaOpen(q))
        .reduce((s, q) => s + quotaRemaining(q), 0),
    );
    const links = occupanciesForOwner(portfolio.units, owner.id);
    map.set(owner.id, {
      owner,
      remaining: totalOpen,
      unitLabels: links.map((l) => l.unit.label),
    });
  }
  return map;
}

function descriptionHintsOwner(
  description: string,
  owner: Owner,
  unitLabels: string[],
): boolean {
  const desc = normText(description);
  if (!desc) return false;
  const name = normText(owner.fullName);
  if (name.length >= 3 && desc.includes(name)) return true;
  // last name token
  const parts = name.split(/\s+/).filter((p) => p.length >= 4);
  if (parts.some((p) => desc.includes(p))) return true;
  return unitLabels.some((label) => {
    const u = normText(label);
    return u.length >= 2 && desc.includes(u);
  });
}

export function alreadyImportedTxnIds(
  receipts: AccountReceipt[],
): Set<string> {
  const ids = new Set<string>();
  for (const receipt of receipts) {
    const notes = receipt.notes ?? "";
    const match = notes.match(/^Bank:([^\s|]+)/);
    if (match) ids.add(match[1]);
  }
  return ids;
}

/**
 * Score each credit against open owner debt. Mutates a working copy of quotas
 * so sequential strong matches don't double-assign the same debt.
 */
export function matchBankTransactions(
  txns: BankTxn[],
  portfolio: Portfolio,
  state: CollectionsState,
): BankTxnMatch[] {
  const imported = alreadyImportedTxnIds(state.receipts);
  let working: CollectionsState = {
    ...state,
    quotas: state.quotas.map((q) => ({ ...q })),
  };
  const results: BankTxnMatch[] = [];

  for (const txn of txns) {
    if (imported.has(txn.id) || (txn.reference && imported.has(txn.reference))) {
      results.push({
        txn,
        confidence: "none",
        reason: "alreadyImported",
      });
      continue;
    }

    const owners = openOwnerAmounts(portfolio, working);
    const amountMatches: string[] = [];
    for (const [ownerId, info] of owners) {
      if (Math.abs(info.remaining - txn.amount) < AMOUNT_EPS && info.remaining > 0) {
        amountMatches.push(ownerId);
      }
    }

    // Also match single open quota line equal to amount (not only total)
    const quotaAmountMatches: { ownerId: string; quotaId: string }[] = [];
    for (const quota of working.quotas) {
      if (!isQuotaOpen(quota)) continue;
      if (Math.abs(quotaRemaining(quota) - txn.amount) < AMOUNT_EPS) {
        quotaAmountMatches.push({ ownerId: quota.ownerId, quotaId: quota.id });
      }
    }

    let ownerId: string | undefined;
    let confidence: MatchConfidence = "none";
    let reason: string | undefined;

    const hinted = [...owners.entries()].filter(([, info]) =>
      descriptionHintsOwner(txn.description, info.owner, info.unitLabels),
    );

    if (amountMatches.length === 1) {
      const only = amountMatches[0];
      const info = owners.get(only)!;
      if (descriptionHintsOwner(txn.description, info.owner, info.unitLabels)) {
        ownerId = only;
        confidence = "strong";
        reason = "exactAmount+nameInDescription";
      } else if (amountMatches.length === 1 && hinted.length === 0) {
        // Unique amount in whole portfolio
        ownerId = only;
        confidence = "strong";
        reason = "uniqueAmount";
      }
    } else if (
      quotaAmountMatches.length === 1 &&
      descriptionHintsOwner(
        txn.description,
        owners.get(quotaAmountMatches[0].ownerId)!.owner,
        owners.get(quotaAmountMatches[0].ownerId)!.unitLabels,
      )
    ) {
      ownerId = quotaAmountMatches[0].ownerId;
      confidence = "strong";
      reason = "exactQuotaAmount+nameInDescription";
    } else if (hinted.length === 1 && amountMatches.includes(hinted[0][0])) {
      ownerId = hinted[0][0];
      confidence = "strong";
      reason = "exactAmount+nameInDescription";
    } else if (amountMatches.length > 1 || hinted.length > 0) {
      confidence = "weak";
      reason =
        amountMatches.length > 1 ? "ambiguousAmount" : "descriptionOnly";
      if (hinted.length === 1) ownerId = hinted[0][0];
      else if (amountMatches.length === 1) ownerId = amountMatches[0];
    } else if (quotaAmountMatches.length === 1) {
      ownerId = quotaAmountMatches[0].ownerId;
      confidence = "weak";
      reason = "exactQuotaAmount";
    }

    let allocations: AllocationInput[] | undefined;
    if (ownerId && (confidence === "strong" || confidence === "weak")) {
      allocations = fifoAllocations(working, ownerId, txn.amount);
      if (confidence === "strong") {
        // Advance working state for subsequent matches
        for (const alloc of allocations) {
          if (alloc.target !== "quota" || !alloc.quotaId) continue;
          working = {
            ...working,
            quotas: working.quotas.map((q) => {
              if (q.id !== alloc.quotaId) return q;
              const paid = roundCurrency(
                (typeof q.paidAmount === "number" ? q.paidAmount : 0) +
                  Number(alloc.amount),
              );
              return {
                ...q,
                paidAmount: Math.min(q.amount, paid),
                status:
                  paid + AMOUNT_EPS >= q.amount
                    ? ("paid" as const)
                    : paid > AMOUNT_EPS
                      ? ("partial" as const)
                      : q.status,
                paymentDate: txn.date,
              };
            }),
          };
        }
      }
    }

    results.push({
      txn,
      confidence,
      ownerId,
      allocations,
      reason,
    });
  }

  return results;
}

/**
 * Recompute FIFO allocations when the manager picks (or changes) an owner
 * on a weak/none row. Keeps existing allocations when the owner is unchanged.
 */
export function withBankMatchOwner(
  match: BankTxnMatch,
  ownerId: string,
  state: CollectionsState,
): BankTxnMatch {
  if (!ownerId) {
    return {
      ...match,
      ownerId: undefined,
      allocations: undefined,
    };
  }
  if (match.ownerId === ownerId && match.allocations?.length) {
    return { ...match, ownerId };
  }
  return {
    ...match,
    ownerId,
    allocations: fifoAllocations(state, ownerId, match.txn.amount),
  };
}

export function bankMatchToPayment(
  match: BankTxnMatch,
  ownerId: string,
  state?: CollectionsState,
): RecordPaymentInput {
  let allocations =
    match.allocations && match.ownerId === ownerId
      ? match.allocations
      : undefined;
  if ((!allocations || allocations.length === 0) && state) {
    allocations = fifoAllocations(state, ownerId, match.txn.amount);
  }
  const ref = match.txn.reference || match.txn.id;
  return {
    ownerId,
    amount: match.txn.amount,
    paymentDate: match.txn.date,
    paymentMethod: "Bank Transfer",
    notes: `Bank:${ref}`,
    allocations,
  };
}

/** Re-export for callers that already have comma CSV */
export { parseCsvText };
