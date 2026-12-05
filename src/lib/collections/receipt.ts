import type { QuotaPayment } from "@/types";
import { roundCurrency } from "@/lib/quota";
import { quotaDueDate, nextSequence, yearFromDate, formatReceiptNumber } from "./ledger-format";
import { todayKey } from "./dates";
import type {
  AccountCharge,
  AccountReceipt,
  AllocationInput,
  AllocationTarget,
  CollectionsState,
  ReceiptAllocation,
  ReceiptKind,
  ReceiptStatus,
  VoidReceiptInput,
} from "./types";

const AMOUNT_EPS = 0.005;

export function formatCreditNoteNumber(year: number, sequence: number): string {
  return `RCN-${year}-${String(sequence).padStart(4, "0")}`;
}

export function quotaPaidAmount(quota: QuotaPayment): number {
  if (typeof quota.paidAmount === "number" && Number.isFinite(quota.paidAmount)) {
    return roundCurrency(Math.max(0, quota.paidAmount));
  }
  return quota.status === "paid" ? roundCurrency(quota.amount) : 0;
}

export function quotaRemaining(quota: QuotaPayment): number {
  return roundCurrency(Math.max(0, quota.amount - quotaPaidAmount(quota)));
}

export function isQuotaOpen(quota: QuotaPayment): boolean {
  return quotaRemaining(quota) > AMOUNT_EPS;
}

/** Collection hold — debt remains; chase/reminders pause. */
export function isQuotaDisputed(quota: QuotaPayment): boolean {
  return quota.disputed === true;
}

export function deriveQuotaStatus(
  quota: Pick<QuotaPayment, "amount" | "monthYear"> & {
    paidAmount: number;
  },
  today = todayKey(),
): QuotaPayment["status"] {
  const paid = roundCurrency(quota.paidAmount);
  if (paid + AMOUNT_EPS >= quota.amount) return "paid";
  if (paid > AMOUNT_EPS) return "partial";
  return today > quotaDueDate(quota.monthYear) ? "overdue" : "pending";
}

export function withQuotaPaidAmount(
  quota: QuotaPayment,
  paidAmount: number,
  paymentDate?: string | null,
): QuotaPayment {
  const nextPaid = roundCurrency(Math.max(0, Math.min(quota.amount, paidAmount)));
  const status = deriveQuotaStatus({
    amount: quota.amount,
    monthYear: quota.monthYear,
    paidAmount: nextPaid,
  });
  const resolvedDate =
    paymentDate != null
      ? String(paymentDate).slice(0, 10)
      : quota.paymentDate != null
        ? String(quota.paymentDate).slice(0, 10)
        : null;
  return {
    ...quota,
    paidAmount: nextPaid,
    status,
    paymentDate:
      status === "paid" || status === "partial" ? resolvedDate : null,
    disputed: status === "paid" ? false : quota.disputed,
  };
}

function parseAmount(value: number | string | undefined): number {
  if (value == null || value === "") return NaN;
  return typeof value === "string" ? parseFloat(value) : value;
}

function mirrorIds(allocations: ReceiptAllocation[]): {
  quotaId: string | null;
  chargeId: string | null;
} {
  const firstQuota = allocations.find((a) => a.target === "quota" && a.quotaId);
  const firstCharge = allocations.find(
    (a) => a.target === "charge" && a.chargeId,
  );
  return {
    quotaId: firstQuota?.quotaId ?? null,
    chargeId: firstCharge?.chargeId ?? null,
  };
}

export function normalizeReceipt(
  raw: Partial<AccountReceipt> &
    Pick<AccountReceipt, "id" | "ownerId" | "date" | "amount" | "number">,
): AccountReceipt {
  const amount = roundCurrency(Number(raw.amount) || 0);
  let allocations = Array.isArray(raw.allocations)
    ? raw.allocations
        .filter((a) => a && Number(a.amount) > 0)
        .map((a) => ({
          id: a.id || `alloc-${crypto.randomUUID()}`,
          target: (a.target ?? "unapplied") as AllocationTarget,
          quotaId: a.quotaId ?? null,
          chargeId: a.chargeId ?? null,
          installmentId: a.installmentId ?? null,
          amount: roundCurrency(Number(a.amount) || 0),
          label: a.label ?? null,
        }))
    : [];

  if (allocations.length === 0) {
    if (raw.quotaId) {
      allocations = [
        {
          id: `alloc-${raw.id}-quota`,
          target: "quota",
          quotaId: raw.quotaId,
          chargeId: null,
          installmentId: null,
          amount,
          label: null,
        },
      ];
    } else if (raw.chargeId) {
      allocations = [
        {
          id: `alloc-${raw.id}-charge`,
          target: "charge",
          quotaId: null,
          chargeId: raw.chargeId,
          installmentId: null,
          amount,
          label: null,
        },
      ];
    } else {
      allocations = [
        {
          id: `alloc-${raw.id}-unapplied`,
          target: "unapplied",
          quotaId: null,
          chargeId: null,
          installmentId: null,
          amount,
          label: null,
        },
      ];
    }
  }

  const mirrors = mirrorIds(allocations);
  const kind: ReceiptKind =
    raw.kind === "credit_note" || String(raw.number ?? "").startsWith("RCN-")
      ? "credit_note"
      : "receipt";
  const status: ReceiptStatus =
    raw.status === "voided" ||
    raw.status === "partially_voided" ||
    raw.status === "issued"
      ? raw.status
      : "issued";

  return {
    id: raw.id,
    ownerId: raw.ownerId,
    condominiumId: raw.condominiumId ?? "",
    kind,
    status,
    date: String(raw.date).slice(0, 10),
    amount,
    paymentMethod: raw.paymentMethod ?? "Bank Transfer",
    notes: raw.notes ?? null,
    year: raw.year ?? yearFromDate(String(raw.date)),
    sequence: raw.sequence ?? 0,
    number: raw.number,
    allocations,
    reversesReceiptId: raw.reversesReceiptId ?? null,
    quotaId: raw.quotaId ?? mirrors.quotaId,
    chargeId: raw.chargeId ?? mirrors.chargeId,
  };
}

export function normalizeQuotaPayment(quota: QuotaPayment): QuotaPayment {
  const paidAmount = quotaPaidAmount(quota);
  const status =
    quota.status === "paid" ||
    quota.status === "partial" ||
    quota.status === "pending" ||
    quota.status === "overdue"
      ? deriveQuotaStatus({
          amount: quota.amount,
          monthYear: quota.monthYear,
          paidAmount,
        })
      : deriveQuotaStatus({
          amount: quota.amount,
          monthYear: quota.monthYear,
          paidAmount,
        });
  // Preserve overdue vs pending from stored status when unpaid
  if (paidAmount <= AMOUNT_EPS) {
    return {
      ...quota,
      paidAmount: 0,
      disputed: quota.disputed === true,
      status:
        quota.status === "overdue" || quota.status === "pending"
          ? quota.status
          : deriveQuotaStatus({
              amount: quota.amount,
              monthYear: quota.monthYear,
              paidAmount: 0,
            }),
    };
  }
  return {
    ...quota,
    paidAmount,
    status,
    paymentDate:
      status === "paid" || status === "partial" ? quota.paymentDate : null,
    disputed: status === "paid" ? false : quota.disputed === true,
  };
}

function buildAllocation(
  input: AllocationInput,
  index: number,
): ReceiptAllocation {
  const amount = roundCurrency(parseAmount(input.amount));
  return {
    id: `alloc-${crypto.randomUUID()}-${index}`,
    target: input.target,
    quotaId: input.quotaId ?? null,
    chargeId: input.chargeId ?? null,
    installmentId: input.installmentId ?? null,
    amount,
    label: input.label ?? null,
  };
}

export function allocationsSum(allocations: ReceiptAllocation[]): number {
  return roundCurrency(
    allocations.reduce((sum, item) => sum + item.amount, 0),
  );
}

export function assertAllocationsMatchAmount(
  allocations: ReceiptAllocation[],
  amount: number,
): void {
  if (allocations.length === 0) throw new Error("noAllocations");
  if (Math.abs(allocationsSum(allocations) - amount) > 0.01) {
    throw new Error("allocationMismatch");
  }
}

/** Open quota / charge lines for an owner, FIFO by due/date. */
export function openDebitLines(
  state: CollectionsState,
  ownerId: string,
): AllocationInput[] {
  const lines: Array<AllocationInput & { sort: string }> = [];

  for (const quota of state.quotas) {
    if (quota.ownerId !== ownerId || !isQuotaOpen(quota)) continue;
    const remaining = quotaRemaining(quota);
    lines.push({
      target: "quota",
      quotaId: quota.id,
      amount: remaining,
      label: quota.monthYear,
      sort: quotaDueDate(quota.monthYear),
    });
  }

  const paidTowardCharge = chargePaidByReceipts(state.receipts);
  for (const charge of state.charges) {
    if (charge.ownerId !== ownerId) continue;
    if (charge.kind === "credit") continue;
    const paid = paidTowardCharge.get(charge.id) ?? 0;
    const remaining = roundCurrency(charge.amount - paid);
    if (remaining <= AMOUNT_EPS) continue;
    lines.push({
      target: "charge",
      chargeId: charge.id,
      amount: remaining,
      label: charge.description,
      sort: charge.date,
    });
  }

  return lines
    .sort((a, b) => a.sort.localeCompare(b.sort))
    .map(({ sort: _sort, ...line }) => line);
}

/** Net amount applied to each charge from issued receipts minus credit notes. */
export function chargePaidByReceipts(
  receipts: AccountReceipt[],
): Map<string, number> {
  const paid = new Map<string, number>();
  for (const receipt of receipts) {
    const sign = receipt.kind === "credit_note" ? -1 : 1;
    for (const alloc of receipt.allocations ?? []) {
      if (alloc.target !== "charge" || !alloc.chargeId) continue;
      paid.set(
        alloc.chargeId,
        roundCurrency((paid.get(alloc.chargeId) ?? 0) + sign * alloc.amount),
      );
    }
  }
  return paid;
}

/**
 * Spread `amount` across open debits FIFO; leftover becomes `unapplied`.
 */
export function fifoAllocations(
  state: CollectionsState,
  ownerId: string,
  amount: number,
  preferQuotaId?: string | null,
): AllocationInput[] {
  const open = openDebitLines(state, ownerId);
  if (preferQuotaId) {
    const preferred = open.find(
      (line) => line.target === "quota" && line.quotaId === preferQuotaId,
    );
    if (preferred) {
      const rest = open.filter((line) => line !== preferred);
      open.splice(0, open.length, preferred, ...rest);
    }
  }

  let remaining = roundCurrency(amount);
  const result: AllocationInput[] = [];
  for (const line of open) {
    if (remaining <= AMOUNT_EPS) break;
    const take = roundCurrency(
      Math.min(remaining, parseAmount(line.amount) || 0),
    );
    if (take <= AMOUNT_EPS) continue;
    result.push({ ...line, amount: take });
    remaining = roundCurrency(remaining - take);
  }
  if (remaining > AMOUNT_EPS) {
    result.push({ target: "unapplied", amount: remaining });
  }
  if (result.length === 0) {
    result.push({ target: "unapplied", amount });
  }
  return result;
}

function applyAllocationsToQuotas(
  quotas: QuotaPayment[],
  allocations: ReceiptAllocation[],
  paymentDate: string,
  sign: 1 | -1,
): QuotaPayment[] {
  const delta = new Map<string, number>();
  for (const alloc of allocations) {
    if (alloc.target !== "quota" || !alloc.quotaId) continue;
    delta.set(
      alloc.quotaId,
      roundCurrency((delta.get(alloc.quotaId) ?? 0) + sign * alloc.amount),
    );
  }
  if (delta.size === 0) return quotas;

  return quotas.map((quota) => {
    const change = delta.get(quota.id);
    if (change == null) return quota;
    return withQuotaPaidAmount(
      quota,
      quotaPaidAmount(quota) + change,
      sign > 0
        ? paymentDate
        : quota.paymentDate != null
          ? String(quota.paymentDate)
          : null,
    );
  });
}

export type IssueReceiptInput = {
  ownerId: string;
  condominiumId: string;
  date: string;
  amount: number;
  paymentMethod: string;
  notes?: string | null;
  allocations: AllocationInput[];
  /** Legacy single-target helpers */
  quotaId?: string | null;
  chargeId?: string | null;
  kind?: ReceiptKind;
  reversesReceiptId?: string | null;
};

export function issueReceipt(
  state: CollectionsState,
  input: IssueReceiptInput,
): { state: CollectionsState; receipt: AccountReceipt } {
  const amount = roundCurrency(input.amount);
  if (!(amount > 0)) throw new Error("invalidAmount");

  const kind: ReceiptKind = input.kind ?? "receipt";
  let allocationInputs = input.allocations;
  if ((!allocationInputs || allocationInputs.length === 0) && input.quotaId) {
    allocationInputs = [
      {
        target: "quota",
        quotaId: input.quotaId,
        amount,
      },
    ];
  }
  if ((!allocationInputs || allocationInputs.length === 0) && input.chargeId) {
    allocationInputs = [
      {
        target: "charge",
        chargeId: input.chargeId,
        amount,
      },
    ];
  }
  if (!allocationInputs || allocationInputs.length === 0) {
    allocationInputs = [{ target: "unapplied", amount }];
  }

  const allocations = allocationInputs.map(buildAllocation);
  assertAllocationsMatchAmount(allocations, amount);

  const year = yearFromDate(input.date);
  const seqField =
    kind === "credit_note" ? "creditNoteSeqByYear" : "receiptSeqByYear";
  const issued = nextSequence(state[seqField], year);
  const number =
    kind === "credit_note"
      ? formatCreditNoteNumber(year, issued.sequence)
      : formatReceiptNumber(year, issued.sequence);
  const mirrors = mirrorIds(allocations);

  const receipt = normalizeReceipt({
    id: crypto.randomUUID(),
    ownerId: input.ownerId,
    condominiumId: input.condominiumId,
    kind,
    status: "issued",
    date: input.date,
    amount,
    paymentMethod: input.paymentMethod,
    notes: input.notes?.trim() || null,
    year,
    sequence: issued.sequence,
    number,
    allocations,
    reversesReceiptId: input.reversesReceiptId ?? null,
    quotaId: mirrors.quotaId,
    chargeId: mirrors.chargeId,
  });

  const sign: 1 | -1 = kind === "credit_note" ? -1 : 1;
  const quotas = applyAllocationsToQuotas(
    state.quotas,
    allocations,
    input.date,
    sign,
  );

  const details = { ...state.details };
  if (sign > 0) {
    for (const alloc of allocations) {
      if (alloc.target !== "quota" || !alloc.quotaId) continue;
      details[alloc.quotaId] = {
        ...details[alloc.quotaId],
        paymentMethod: receipt.paymentMethod,
        receiptNumber: receipt.number,
        notes: receipt.notes ?? undefined,
        timestamp: new Date().toISOString(),
      };
    }
  }

  return {
    receipt,
    state: {
      ...state,
      quotas,
      details,
      receipts: [...state.receipts, receipt],
      [seqField]: issued.seqByYear,
    },
  };
}

function voidedAmountSoFar(
  receipts: AccountReceipt[],
  receiptId: string,
): number {
  return roundCurrency(
    receipts
      .filter(
        (r) =>
          r.kind === "credit_note" &&
          r.reversesReceiptId === receiptId &&
          r.status === "issued",
      )
      .reduce((sum, r) => sum + r.amount, 0),
  );
}

/**
 * Issue a credit note that reverses (part of) an issued receipt and
 * rolls back quota paidAmount via mirrored allocations.
 */
export function voidReceipt(
  state: CollectionsState,
  input: VoidReceiptInput,
): { state: CollectionsState; receipt: AccountReceipt } {
  const original = state.receipts.find((r) => r.id === input.receiptId);
  if (!original) throw new Error("receiptNotFound");
  if (original.kind !== "receipt") throw new Error("notVoidable");
  if (original.status === "voided") throw new Error("alreadyVoided");

  const already = voidedAmountSoFar(state.receipts, original.id);
  const remaining = roundCurrency(original.amount - already);
  if (remaining <= AMOUNT_EPS) throw new Error("alreadyVoided");

  const requested = parseAmount(input.amount);
  const voidAmount = roundCurrency(
    Number.isFinite(requested) && requested > 0
      ? Math.min(requested, remaining)
      : remaining,
  );
  if (voidAmount <= AMOUNT_EPS) throw new Error("invalidAmount");

  // Mirror allocations proportionally from what is still active on the original.
  const priorNotes = state.receipts.filter(
    (r) => r.kind === "credit_note" && r.reversesReceiptId === original.id,
  );
  const reversedByAlloc = new Map<string, number>();
  for (const note of priorNotes) {
    for (const alloc of note.allocations) {
      const key = alloc.id.replace(/^void-/, "").replace(/-\d+$/, "") || alloc.quotaId || alloc.chargeId || alloc.target;
      // Track by target identity
      const identity =
        alloc.quotaId ||
        alloc.chargeId ||
        alloc.installmentId ||
        alloc.target;
      reversedByAlloc.set(
        identity,
        roundCurrency((reversedByAlloc.get(identity) ?? 0) + alloc.amount),
      );
    }
  }

  let left = voidAmount;
  const mirror: AllocationInput[] = [];
  for (const alloc of original.allocations) {
    if (left <= AMOUNT_EPS) break;
    const identity =
      alloc.quotaId ||
      alloc.chargeId ||
      alloc.installmentId ||
      alloc.target;
    const alreadyRev = reversedByAlloc.get(identity) ?? 0;
    const available = roundCurrency(alloc.amount - alreadyRev);
    if (available <= AMOUNT_EPS) continue;
    const take = roundCurrency(Math.min(left, available));
    mirror.push({
      target: alloc.target,
      quotaId: alloc.quotaId,
      chargeId: alloc.chargeId,
      installmentId: alloc.installmentId,
      amount: take,
      label: alloc.label,
    });
    left = roundCurrency(left - take);
  }
  if (left > AMOUNT_EPS) {
    mirror.push({ target: "unapplied", amount: left });
  }

  const reason = input.reason?.trim();
  const issued = issueReceipt(state, {
    ownerId: original.ownerId,
    condominiumId: original.condominiumId,
    date: todayKey(),
    amount: voidAmount,
    paymentMethod: original.paymentMethod,
    notes: reason || `Void ${original.number}`,
    allocations: mirror,
    kind: "credit_note",
    reversesReceiptId: original.id,
  });

  const totalVoided = roundCurrency(already + voidAmount);
  const nextStatus: ReceiptStatus =
    totalVoided + AMOUNT_EPS >= original.amount
      ? "voided"
      : "partially_voided";

  const receipts = issued.state.receipts.map((r) =>
    r.id === original.id ? { ...r, status: nextStatus } : r,
  );

  return {
    receipt: issued.receipt,
    state: { ...issued.state, receipts },
  };
}

/** Rebuild paidAmount on quotas from all receipt allocations (net of credit notes). */
export function recomputeQuotaPaidAmounts(
  quotas: QuotaPayment[],
  receipts: AccountReceipt[],
): QuotaPayment[] {
  const paid = new Map<string, number>();
  const lastDate = new Map<string, string>();
  for (const receipt of receipts) {
    const sign = receipt.kind === "credit_note" ? -1 : 1;
    for (const alloc of receipt.allocations ?? []) {
      if (alloc.target !== "quota" || !alloc.quotaId) continue;
      paid.set(
        alloc.quotaId,
        roundCurrency((paid.get(alloc.quotaId) ?? 0) + sign * alloc.amount),
      );
      if (sign > 0) {
        const prev = lastDate.get(alloc.quotaId);
        if (!prev || receipt.date > prev) lastDate.set(alloc.quotaId, receipt.date);
      }
    }
  }

  return quotas.map((quota) => {
    const fromReceipts = paid.get(quota.id);
    if (fromReceipts == null) {
      // Keep legacy paid quotas that have no receipt allocation yet
      return normalizeQuotaPayment(quota);
    }
    return withQuotaPaidAmount(
      quota,
      Math.max(0, fromReceipts),
      lastDate.get(quota.id) ??
        (quota.paymentDate != null ? String(quota.paymentDate) : null),
    );
  });
}
