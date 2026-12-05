import type { Condominium, Owner, QuotaPayment, Unit } from "@/types";
import type { Organization } from "@/app/[locale]/account/types";
import { roundCurrency } from "@/lib/quota";
import { occupanciesForOwner } from "@/lib/portfolio/occupancy";
import type { OccupancyOnUnit } from "@/lib/portfolio/occupancy";
import { todayKey } from "./dates";
import type {
  AccountCharge,
  AccountReceipt,
  BankCsvColumnMapState,
  ChargeKind,
  CollectionsState,
  InstallmentStatus,
  LedgerMovement,
  PaymentAgreement,
  DebtCertificate,
} from "./types";

function normalizeBankCsvColumnMap(
  value: CollectionsState["bankCsvColumnMap"] | undefined,
): BankCsvColumnMapState | null {
  if (!value || typeof value !== "object") return null;
  if (
    typeof value.date !== "number" ||
    typeof value.amount !== "number" ||
    typeof value.description !== "number"
  ) {
    return null;
  }
  return {
    date: value.date,
    amount: value.amount,
    description: value.description,
    iban: typeof value.iban === "number" ? value.iban : (value.iban ?? null),
    reference:
      typeof value.reference === "number"
        ? value.reference
        : (value.reference ?? null),
  };
}
import {
  chargePaidByReceipts,
  issueReceipt as issueReceiptCore,
  normalizeQuotaPayment,
  normalizeReceipt,
  quotaPaidAmount,
  quotaRemaining,
  recomputeQuotaPaidAmounts,
  type IssueReceiptInput,
} from "./receipt";
import {
  formatAgreementNumber,
  formatCertificateNumber,
  formatReceiptNumber,
  nextSequence,
  quotaDueDate,
  yearFromDate,
} from "./ledger-format";

export {
  formatAgreementNumber,
  formatCertificateNumber,
  formatReceiptNumber,
  nextSequence,
  quotaDueDate,
  yearFromDate,
};

export const CHARGE_KINDS: ChargeKind[] = [
  "opening",
  "charge",
  "credit",
  "extraordinary",
  "mora",
];

const CHARGE_KIND_SET = new Set<string>(CHARGE_KINDS);

export function isChargeKind(value: string): value is ChargeKind {
  return CHARGE_KIND_SET.has(value);
}

export function parseChargeKind(value: string | undefined): ChargeKind {
  const kind = value ?? "";
  return isChargeKind(kind) ? kind : "charge";
}

export function groupByOwnerId<T extends { ownerId: string }>(
  items: T[],
): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const list = map.get(item.ownerId);
    if (list) list.push(item);
    else map.set(item.ownerId, [item]);
  }
  return map;
}

export function emptyLedgerFields(): Pick<
  CollectionsState,
  | "charges"
  | "receipts"
  | "certificates"
  | "agreements"
  | "receiptSeqByYear"
  | "creditNoteSeqByYear"
  | "certificateSeqByYear"
  | "agreementSeqByYear"
  | "contactAttempts"
  | "collectionsDigestDate"
  | "batchIdempotency"
  | "bankCsvColumnMap"
> {
  return {
    charges: [],
    receipts: [],
    certificates: [],
    agreements: [],
    receiptSeqByYear: {},
    creditNoteSeqByYear: {},
    certificateSeqByYear: {},
    agreementSeqByYear: {},
    contactAttempts: [],
    collectionsDigestDate: null,
    batchIdempotency: {},
    bankCsvColumnMap: null,
  };
}

/** Fill ledger collections and backfill sequential receipts for paid quotas. */
export function normalizeLedger(state: CollectionsState): CollectionsState {
  const charges = Array.isArray(state.charges) ? state.charges : [];
  let receipts = (Array.isArray(state.receipts) ? state.receipts : []).map(
    (receipt) => normalizeReceipt(receipt),
  );
  const certificates = Array.isArray(state.certificates)
    ? state.certificates
    : [];
  let receiptSeqByYear =
    state.receiptSeqByYear && typeof state.receiptSeqByYear === "object"
      ? { ...state.receiptSeqByYear }
      : {};
  const creditNoteSeqByYear =
    state.creditNoteSeqByYear && typeof state.creditNoteSeqByYear === "object"
      ? { ...state.creditNoteSeqByYear }
      : {};
  const certificateSeqByYear =
    state.certificateSeqByYear && typeof state.certificateSeqByYear === "object"
      ? { ...state.certificateSeqByYear }
      : {};
  const agreementSeqByYear =
    state.agreementSeqByYear && typeof state.agreementSeqByYear === "object"
      ? { ...state.agreementSeqByYear }
      : {};
  const details =
    state.details && typeof state.details === "object"
      ? { ...state.details }
      : {};

  const covered = new Set<string>();
  for (const receipt of receipts) {
    if (receipt.kind === "credit_note") continue;
    for (const alloc of receipt.allocations) {
      if (alloc.target === "quota" && alloc.quotaId) covered.add(alloc.quotaId);
    }
    if (receipt.quotaId) covered.add(receipt.quotaId);
  }

  const unpaidReceipts = (state.quotas ?? [])
    .filter(
      (quota) =>
        quota.status === "paid" &&
        quota.paymentDate &&
        !covered.has(quota.id),
    )
    .sort((a, b) =>
      String(a.paymentDate).localeCompare(String(b.paymentDate)),
    );

  for (const quota of unpaidReceipts) {
    const date = String(quota.paymentDate).slice(0, 10);
    const year = yearFromDate(date);
    const issued = nextSequence(receiptSeqByYear, year);
    receiptSeqByYear = issued.seqByYear;
    const number = formatReceiptNumber(year, issued.sequence);
    const receipt = normalizeReceipt({
      id: `rcpt-${quota.id}`,
      ownerId: quota.ownerId,
      condominiumId: "",
      date,
      amount: quota.amount,
      paymentMethod: details[quota.id]?.paymentMethod ?? "Bank Transfer",
      notes: details[quota.id]?.notes ?? null,
      year,
      sequence: issued.sequence,
      number,
      quotaId: quota.id,
      allocations: [
        {
          id: `alloc-rcpt-${quota.id}`,
          target: "quota",
          quotaId: quota.id,
          amount: quota.amount,
          label: quota.monthYear,
        },
      ],
    });
    receipts.push(receipt);
    details[quota.id] = {
      ...details[quota.id],
      receiptNumber: number,
    };
  }

  const quotas = recomputeQuotaPaidAmounts(
    (Array.isArray(state.quotas) ? state.quotas : []).map(normalizeQuotaPayment),
    receipts,
  );

  return {
    quotas,
    details,
    charges,
    receipts,
    certificates,
    agreements: refreshAgreementInstallments(
      Array.isArray(state.agreements) ? state.agreements : [],
    ),
    receiptSeqByYear,
    creditNoteSeqByYear,
    certificateSeqByYear,
    agreementSeqByYear,
    contactAttempts: Array.isArray(state.contactAttempts)
      ? state.contactAttempts
      : [],
    collectionsDigestDate:
      typeof state.collectionsDigestDate === "string"
        ? state.collectionsDigestDate
        : null,
    batchIdempotency:
      state.batchIdempotency && typeof state.batchIdempotency === "object"
        ? state.batchIdempotency
        : {},
    bankCsvColumnMap: normalizeBankCsvColumnMap(state.bankCsvColumnMap),
  };
}

/** Pending installments past their due date become overdue. */
export function refreshAgreementInstallments(
  agreements: PaymentAgreement[],
  today = todayKey(),
): PaymentAgreement[] {
  return agreements.map((agreement) => {
    if (agreement.status !== "active") return agreement;
    let changed = false;
    const installments = agreement.installments.map((item) => {
      if (item.status === "paid") return item;
      const status: InstallmentStatus =
        item.dueDate < today ? "overdue" : "pending";
      if (status === item.status) return item;
      changed = true;
      return { ...item, status };
    });
    return changed ? { ...agreement, installments } : agreement;
  });
}

/** Issue a receipt (or credit note) with allocations and apply paidAmount. */
export function issueReceipt(
  state: CollectionsState,
  input: IssueReceiptInput & {
    /** @deprecated use allocations */
    quotaId?: string | null;
  },
): { state: CollectionsState; receipt: AccountReceipt } {
  return issueReceiptCore(state, input);
}

export function addChargesToState(
  state: CollectionsState,
  charges: AccountCharge[],
): CollectionsState {
  if (charges.length === 0) return state;
  return { ...state, charges: [...state.charges, ...charges] };
}

export function addChargeToState(
  state: CollectionsState,
  charge: AccountCharge,
): CollectionsState {
  return addChargesToState(state, [charge]);
}

export function buildExtract(
  ownerId: string,
  quotas: QuotaPayment[],
  charges: AccountCharge[],
  receipts: AccountReceipt[],
  asOfDate?: string,
): LedgerMovement[] {
  const cutoff = asOfDate?.slice(0, 10);
  const rows: Omit<LedgerMovement, "balance">[] = [];

  for (const quota of quotas) {
    if (quota.ownerId !== ownerId) continue;
    const date = quotaDueDate(quota.monthYear);
    if (cutoff && date > cutoff) continue;
    rows.push({
      id: `quota-${quota.id}`,
      date,
      side: "debit",
      source: "quota",
      description: quota.monthYear,
      amount: quota.amount,
      quotaId: quota.id,
    });
  }

  for (const charge of charges) {
    if (charge.ownerId !== ownerId) continue;
    if (cutoff && charge.date > cutoff) continue;
    rows.push({
      id: `charge-${charge.id}`,
      date: charge.date,
      side: charge.kind === "credit" ? "credit" : "debit",
      source: "charge",
      description: charge.description,
      amount: charge.amount,
      chargeId: charge.id,
      chargeKind: charge.kind,
    });
  }

  for (const receipt of receipts) {
    if (receipt.ownerId !== ownerId) continue;
    if (cutoff && receipt.date > cutoff) continue;
    const kind = receipt.kind ?? "receipt";
    const firstQuota = receipt.allocations?.find((a) => a.quotaId)?.quotaId;
    const firstCharge = receipt.allocations?.find((a) => a.chargeId)?.chargeId;
    rows.push({
      id: `receipt-${receipt.id}`,
      date: receipt.date,
      side: kind === "credit_note" ? "debit" : "credit",
      source: "receipt",
      description: receipt.number,
      amount: receipt.amount,
      receiptNumber: receipt.number,
      receiptId: receipt.id,
      notes: receipt.notes,
      quotaId: receipt.quotaId ?? firstQuota ?? undefined,
      chargeId: receipt.chargeId ?? firstCharge ?? undefined,
      receiptKind: kind,
    });
  }

  rows.sort((a, b) => {
    const dateCmp = a.date.localeCompare(b.date);
    if (dateCmp !== 0) return dateCmp;
    if (a.side !== b.side) return a.side === "debit" ? -1 : 1;
    return a.id.localeCompare(b.id);
  });

  let balance = 0;
  return rows.map((row) => {
    balance = roundCurrency(
      balance + (row.side === "debit" ? row.amount : -row.amount),
    );
    return { ...row, balance };
  });
}

export function closingBalance(movements: LedgerMovement[]): number {
  return movements.at(-1)?.balance ?? 0;
}

export function accountBalance(
  ownerId: string,
  quotas: QuotaPayment[],
  charges: AccountCharge[],
  receipts: AccountReceipt[],
  asOfDate?: string,
): number {
  return Math.max(
    0,
    closingBalance(buildExtract(ownerId, quotas, charges, receipts, asOfDate)),
  );
}

export function previewDebt(
  ownerId: string,
  quotas: QuotaPayment[],
  charges: AccountCharge[],
  receipts: AccountReceipt[],
  asOfDate?: string,
) {
  return {
    items: openDebtItems(ownerId, quotas, charges, receipts, asOfDate),
    total: accountBalance(ownerId, quotas, charges, receipts, asOfDate),
  };
}

export type CertificateOpenItem = {
  date: string;
  description: string;
  amount: number;
  source: LedgerMovement["source"];
};

export function openDebtItems(
  ownerId: string,
  quotas: QuotaPayment[],
  charges: AccountCharge[],
  receipts: AccountReceipt[] = [],
  asOfDate?: string,
): CertificateOpenItem[] {
  const cutoff = asOfDate?.slice(0, 10);
  const items: CertificateOpenItem[] = [];

  for (const quota of quotas) {
    if (quota.ownerId !== ownerId) continue;
    const due = quotaDueDate(quota.monthYear);
    if (cutoff && due > cutoff) continue;
    const remaining = quotaRemaining(quota);
    if (remaining <= 0.005) continue;
    // If fully paid by cutoff via paymentDate and status paid, skip
    const paidOn = quota.paymentDate
      ? String(quota.paymentDate).slice(0, 10)
      : null;
    const paidByCutoff =
      quota.status === "paid" && paidOn && (!cutoff || paidOn <= cutoff);
    if (paidByCutoff) continue;
    items.push({
      date: due,
      description: quota.monthYear,
      amount: remaining,
      source: "quota",
    });
  }

  const paidToward = chargePaidByReceipts(receipts);
  for (const charge of charges) {
    if (charge.ownerId !== ownerId) continue;
    if (cutoff && charge.date > cutoff) continue;
    if (charge.kind === "credit") {
      items.push({
        date: charge.date,
        description: charge.description,
        amount: -charge.amount,
        source: "charge",
      });
      continue;
    }
    const paid = paidToward.get(charge.id) ?? 0;
    const remaining = roundCurrency(charge.amount - paid);
    if (remaining <= 0.005) continue;
    items.push({
      date: charge.date,
      description: charge.description,
      amount: remaining,
      source: "charge",
    });
  }

  return items.sort((a, b) => a.date.localeCompare(b.date));
}

export type CertificateView = {
  certificate: DebtCertificate;
  owner: Owner;
  occupancies: OccupancyOnUnit[];
  condominium: Condominium | undefined;
  organization: Organization | null;
  openItems: CertificateOpenItem[];
  totalDue: number;
};

export function buildCertificateView(
  certificate: DebtCertificate,
  input: {
    owner: Owner;
    units: Unit[];
    condominiums: Condominium[];
    organization: Organization | null;
    quotas: QuotaPayment[];
    charges: AccountCharge[];
    receipts?: AccountReceipt[];
  },
): CertificateView {
  const occupancies = occupanciesForOwner(input.units, input.owner.id);
  const condominium =
    input.condominiums.find((c) => c.id === certificate.condominiumId) ??
    (occupancies[0]
      ? input.condominiums.find(
          (c) => c.id === occupancies[0].unit.condominiumId,
        )
      : undefined);
  const receipts = input.receipts ?? [];
  const { items: openItems, total: totalDue } = previewDebt(
    input.owner.id,
    input.quotas,
    input.charges,
    receipts,
    certificate.asOfDate,
  );

  return {
    certificate: { ...certificate, totalDue },
    owner: input.owner,
    occupancies,
    condominium,
    organization: input.organization,
    openItems,
    totalDue,
  };
}

// Re-export helpers used by other modules that previously imported paidAmount helpers
export { quotaPaidAmount, quotaRemaining, normalizeReceipt };
