import { mockQuotaPayments } from "@/fixtures/domain";
import type { Owner, QuotaPayment } from "@/types";
import { monthYearFromDate, previousMonthYear } from "./dates";
import {
  EMPTY_COLLECTIONS,
  type CollectionsState,
  type PaymentDetails,
} from "./types";
import { emptyLedgerFields } from "./ledger";
import { isQuotaOpen, quotaRemaining, withQuotaPaidAmount } from "./receipt";

const STORAGE_PREFIX = "condoai.collections.";

const isBrowser = (): boolean => typeof window !== "undefined";

function storageKey(email: string): string {
  return `${STORAGE_PREFIX}${email.trim().toLowerCase()}`;
}

/** Seed pending/overdue quotas for onboarded portfolios with no history yet. */
export function seedQuotasForOwners(
  owners: Owner[],
  now = new Date(),
): CollectionsState {
  const prev = previousMonthYear(now);
  const current = monthYearFromDate(now);
  const prevStatus = now.getDate() >= 8 ? ("overdue" as const) : ("pending" as const);

  const quotas = owners.flatMap((owner) => [
    {
      id: `seed-${owner.id}-${prev}`,
      ownerId: owner.id,
      monthYear: prev,
      amount: owner.monthlyQuota,
      status: prevStatus,
      paymentDate: null,
      paidAmount: 0,
    },
    {
      id: `seed-${owner.id}-${current}`,
      ownerId: owner.id,
      monthYear: current,
      amount: owner.monthlyQuota,
      status: "pending" as const,
      paymentDate: null,
      paidAmount: 0,
    },
  ]);
  return { quotas, details: {}, ...emptyLedgerFields() };
}

export function defaultCollections(
  isDemo: boolean,
  owners: Owner[],
): CollectionsState {
  if (isDemo) {
    return {
      quotas: mockQuotaPayments.map((q) => ({ ...q })),
      details: {},
      ...emptyLedgerFields(),
    };
  }
  if (owners.length === 0) return { ...EMPTY_COLLECTIONS };
  return seedQuotasForOwners(owners);
}

export function readCollections(email: string): CollectionsState | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(storageKey(email));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CollectionsState;
    return {
      quotas: Array.isArray(parsed.quotas) ? parsed.quotas : [],
      details:
        parsed.details && typeof parsed.details === "object"
          ? parsed.details
          : {},
      charges: Array.isArray(parsed.charges) ? parsed.charges : [],
      receipts: Array.isArray(parsed.receipts) ? parsed.receipts : [],
      certificates: Array.isArray(parsed.certificates)
        ? parsed.certificates
        : [],
      agreements: Array.isArray(parsed.agreements) ? parsed.agreements : [],
      receiptSeqByYear:
        parsed.receiptSeqByYear && typeof parsed.receiptSeqByYear === "object"
          ? parsed.receiptSeqByYear
          : {},
      creditNoteSeqByYear:
        parsed.creditNoteSeqByYear &&
        typeof parsed.creditNoteSeqByYear === "object"
          ? parsed.creditNoteSeqByYear
          : {},
      certificateSeqByYear:
        parsed.certificateSeqByYear &&
        typeof parsed.certificateSeqByYear === "object"
          ? parsed.certificateSeqByYear
          : {},
      agreementSeqByYear:
        parsed.agreementSeqByYear && typeof parsed.agreementSeqByYear === "object"
          ? parsed.agreementSeqByYear
          : {},
      contactAttempts: Array.isArray(parsed.contactAttempts)
        ? parsed.contactAttempts
        : [],
      collectionsDigestDate:
        typeof parsed.collectionsDigestDate === "string"
          ? parsed.collectionsDigestDate
          : null,
      batchIdempotency:
        parsed.batchIdempotency && typeof parsed.batchIdempotency === "object"
          ? parsed.batchIdempotency
          : {},
      bankCsvColumnMap:
        parsed.bankCsvColumnMap &&
        typeof parsed.bankCsvColumnMap === "object" &&
        typeof parsed.bankCsvColumnMap.date === "number" &&
        typeof parsed.bankCsvColumnMap.amount === "number" &&
        typeof parsed.bankCsvColumnMap.description === "number"
          ? parsed.bankCsvColumnMap
          : null,
    };
  } catch {
    window.localStorage.removeItem(storageKey(email));
    return null;
  }
}

/**
 * @deprecated Browser collections persistence is quarantined — the workspace
 * store (`.data/store.json` / API) is authoritative. Kept for migration reads.
 */
export function writeCollections(
  email: string,
  state: CollectionsState,
): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(storageKey(email), JSON.stringify(state));
}

export function loadCollections(
  email: string,
  isDemo: boolean,
  owners: Owner[],
): CollectionsState {
  const stored = readCollections(email);
  if (stored && (stored.quotas.length > 0 || (!isDemo && owners.length === 0))) {
    return stored;
  }

  const seeded = defaultCollections(isDemo, owners);
  writeCollections(email, seeded);
  return seeded;
}

function withDetails(
  state: CollectionsState,
  quotaId: string,
  details?: PaymentDetails,
): Record<string, PaymentDetails> {
  if (!details) return state.details;
  return {
    ...state.details,
    [quotaId]: { ...state.details[quotaId], ...details },
  };
}

export function markQuotaPaid(
  state: CollectionsState,
  quotaId: string,
  paymentDate: string,
  details?: PaymentDetails,
): CollectionsState {
  return {
    ...state,
    quotas: state.quotas.map((q) =>
      q.id === quotaId
        ? withQuotaPaidAmount(q, q.amount, paymentDate)
        : q,
    ),
    details: withDetails(state, quotaId, details),
  };
}

export function appendPaidQuota(
  state: CollectionsState,
  quota: QuotaPayment,
  details?: PaymentDetails,
): CollectionsState {
  const paid = {
    ...quota,
    paidAmount: quota.paidAmount ?? quota.amount,
    status: "paid" as const,
  };
  return {
    ...state,
    quotas: [paid, ...state.quotas],
    details: withDetails(state, quota.id, details),
  };
}

export function findOpenQuota(
  quotas: QuotaPayment[],
  ownerId: string,
  amount?: number,
): QuotaPayment | undefined {
  const open = quotas.filter(
    (q) => q.ownerId === ownerId && isQuotaOpen(q),
  );
  if (amount != null && Number.isFinite(amount)) {
    const exact = open.find(
      (q) => Math.abs(quotaRemaining(q) - amount) < 0.01,
    );
    if (exact) return exact;
    const full = open.find((q) => Math.abs(q.amount - amount) < 0.01);
    if (full) return full;
  }
  return open[0];
}
