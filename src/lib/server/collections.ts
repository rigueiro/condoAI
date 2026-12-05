import type { Owner, QuotaPayment } from "@/types";
import { isDemoEmail } from "@/lib/auth/constants";
import { seedQuotasForOwners } from "@/lib/collections/storage";
import { occupanciesForOwner } from "@/lib/portfolio/occupancy";
import { todayKey } from "@/lib/collections/dates";
import {
  EMPTY_COLLECTIONS,
  type AccountCharge,
  type AddChargeInput,
  type CollectionsState,
  type ContactAttempt,
  type CreateAgreementInput,
  type IssueCertificateInput,
  type PayInstallmentInput,
  type PaymentBatchIdempotencyEntry,
  type PaymentBatchRowResult,
  type RecordPaymentInput,
  type RecordPaymentsBatchInput,
  type RecordPaymentsBatchResult,
  type VoidReceiptInput,
} from "@/lib/collections/types";
import { MAX_PAYMENT_IMPORT_ROWS } from "@/lib/collections/payment-import";
import { mergeContactAttemptLists } from "@/lib/collections/reminders";
import {
  addChargeToState,
  buildCertificateView,
  formatCertificateNumber,
  issueReceipt,
  nextSequence,
  normalizeLedger,
  parseChargeKind,
  yearFromDate,
  type CertificateView,
} from "@/lib/collections/ledger";
import {
  fifoAllocations,
  voidReceipt as voidReceiptInState,
} from "@/lib/collections/receipt";
import { pickApprovedBudget } from "@/lib/reports/budget";
import { normalizeAnnualBudget } from "@/lib/finance/budget";
import {
  applyOrdinaryRun,
  isMonthYear,
  previewOrdinaryMonth,
  yearFromMonthYear,
  type IssueOrdinaryInput,
  type IssueOrdinaryResult,
} from "@/lib/collections/quota-run";
import {
  cancelAgreementInState,
  createAgreementInState,
  defaultAgreementInState,
  payInstallmentInState,
} from "@/lib/collections/agreement";
import {
  buildDemoCollections,
  buildDemoFinance,
  withDemoExtraordinaryCharges,
  withDemoExtraordinaryPayments,
  withDemoQuotaEdgeCases,
} from "./demo";
import { getPortfolio } from "./portfolio";
import { readStore, writeStore } from "./store";

export type {
  AddChargeInput,
  IssueCertificateInput,
  RecordPaymentInput,
  RecordPaymentsBatchInput,
  RecordPaymentsBatchResult,
  CreateAgreementInput,
  PayInstallmentInput,
  VoidReceiptInput,
};

const MAX_BATCH_IDEMPOTENCY_ENTRIES = 100;

function normalizeCollections(parsed: CollectionsState): CollectionsState {
  return normalizeLedger(parsed);
}

function pruneBatchIdempotency(
  entries: Record<string, PaymentBatchIdempotencyEntry>,
): Record<string, PaymentBatchIdempotencyEntry> {
  const sorted = Object.entries(entries).sort((a, b) =>
    b[1].at.localeCompare(a[1].at),
  );
  return Object.fromEntries(sorted.slice(0, MAX_BATCH_IDEMPOTENCY_ENTRIES));
}

function saveCollections(
  email: string,
  state: CollectionsState,
): CollectionsState {
  const key = email.trim().toLowerCase();
  const next = normalizeCollections(state);
  const store = readStore();
  store.collections[key] = next;
  writeStore(store);
  return next;
}

/** Persist an already-mutated collections snapshot (transfer composes in memory). */
export function persistCollections(
  email: string,
  state: CollectionsState,
): CollectionsState {
  return saveCollections(email, state);
}

/** Read budgets without importing getFinance (circular with this module). */
function budgetsForWorkspace(email: string) {
  const key = email.trim().toLowerCase();
  const existing = readStore().finance[key];
  const finance =
    existing ?? (isDemoEmail(key) ? buildDemoFinance() : undefined);
  return (finance?.budgets ?? []).map(normalizeAnnualBudget);
}

function condominiumIdForOwner(email: string, ownerId: string): string {
  const portfolio = getPortfolio(email);
  return occupanciesForOwner(portfolio.units, ownerId)[0]?.unit.condominiumId ?? "";
}

function loadCollections(email: string): {
  key: string;
  state: CollectionsState;
} {
  const key = email.trim().toLowerCase();
  const existing = readStore().collections[key];

  if (existing?.quotas.length) {
    let state = normalizeCollections(existing);
    if (isDemoEmail(key)) {
      const next = withDemoExtraordinaryPayments(
        withDemoExtraordinaryCharges(withDemoQuotaEdgeCases(state)),
      );
      if (next !== state) {
        const store = readStore();
        store.collections[key] = next;
        writeStore(store);
        state = next;
      }
    }
    return { key, state };
  }
  if (isDemoEmail(key)) {
    return { key, state: buildDemoCollections() };
  }
  const owners = getPortfolio(key).owners;
  if (owners.length === 0) {
    return {
      key,
      state: existing ? normalizeCollections(existing) : { ...EMPTY_COLLECTIONS },
    };
  }
  return { key, state: seedQuotasForOwners(owners) };
}

/** Load collections. Demo fixtures are in-memory until a mutation persists them. */
export function getCollections(email: string): CollectionsState {
  return loadCollections(email).state;
}

export function upsertQuota(
  email: string,
  quota: QuotaPayment,
): CollectionsState {
  const current = getCollections(email);
  const exists = current.quotas.some((q) => q.id === quota.id);
  const quotas = exists
    ? current.quotas.map((q) => (q.id === quota.id ? quota : q))
    : [...current.quotas, quota];
  return saveCollections(email, { ...current, quotas });
}

export function createQuota(
  email: string,
  quota: Omit<QuotaPayment, "id"> & { id?: string },
): CollectionsState {
  const id = quota.id ?? `quota-${crypto.randomUUID()}`;
  return upsertQuota(email, { ...quota, id });
}

/** Toggle collection hold on open quotas. Paid quotas ignore the flag. */
export function setQuotasDisputed(
  email: string,
  quotaIds: string[],
  disputed: boolean,
): CollectionsState {
  const idSet = new Set(quotaIds);
  const current = getCollections(email);
  const quotas = current.quotas.map((quota) => {
    if (!idSet.has(quota.id)) return quota;
    if (quota.status === "paid") {
      return { ...quota, disputed: false };
    }
    return { ...quota, disputed };
  });
  return saveCollections(email, { ...current, quotas });
}

/** Persist chase attempts into the workspace ledger (multi-device). */
export function recordContactAttempts(
  email: string,
  attempts: ContactAttempt[],
): CollectionsState {
  if (!Array.isArray(attempts) || attempts.length === 0) {
    return getCollections(email);
  }
  const current = getCollections(email);
  return saveCollections(email, {
    ...current,
    contactAttempts: mergeContactAttemptLists(
      current.contactAttempts ?? [],
      attempts,
    ),
  });
}

export function markCollectionsDigestSent(
  email: string,
  date = todayKey(),
): CollectionsState {
  const current = getCollections(email);
  return saveCollections(email, {
    ...current,
    collectionsDigestDate: date,
  });
}

export function saveBankCsvColumnMap(
  email: string,
  map: CollectionsState["bankCsvColumnMap"],
): CollectionsState {
  const current = getCollections(email);
  return saveCollections(email, {
    ...current,
    bankCsvColumnMap: map,
  });
}

export function deleteQuota(
  email: string,
  quotaId: string,
): CollectionsState {
  const current = getCollections(email);
  const { [quotaId]: _removed, ...details } = current.details;
  void _removed;
  return saveCollections(email, {
    ...current,
    quotas: current.quotas.filter((q) => q.id !== quotaId),
    details,
    receipts: current.receipts.map((receipt) =>
      receipt.quotaId === quotaId ? { ...receipt, quotaId: null } : receipt,
    ),
  });
}

function applyPaymentToState(
  state: CollectionsState,
  portfolio: ReturnType<typeof getPortfolio>,
  input: RecordPaymentInput,
): {
  state: CollectionsState;
  quotaId: string | null;
  receiptId: string;
} {
  const amount =
    typeof input.amount === "string"
      ? parseFloat(input.amount)
      : input.amount;
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("invalidAmount");
  }
  if (!input.ownerId) throw new Error("badRequest");

  const owner = portfolio.owners.find((o: Owner) => o.id === input.ownerId);
  if (!owner) throw new Error("notFound");

  const paidOn = input.paymentDate ?? todayKey();
  const condominiumId =
    occupanciesForOwner(portfolio.units, owner.id)[0]?.unit.condominiumId ?? "";

  const preferQuotaId =
    input.quotaId && state.quotas.some((q) => q.id === input.quotaId)
      ? input.quotaId
      : undefined;

  const allocations =
    input.allocations && input.allocations.length > 0
      ? input.allocations
      : fifoAllocations(state, owner.id, amount, preferQuotaId);

  const issued = issueReceipt(state, {
    ownerId: owner.id,
    condominiumId,
    date: paidOn,
    amount,
    paymentMethod: input.paymentMethod ?? "Bank Transfer",
    notes: input.notes,
    allocations,
  });
  const quotaId =
    issued.receipt.allocations.find((a) => a.quotaId)?.quotaId ??
    issued.receipt.quotaId ??
    null;
  return {
    state: issued.state,
    quotaId,
    receiptId: issued.receipt.id,
  };
}

export function recordPayment(
  email: string,
  input: RecordPaymentInput,
): { quotaId: string | null; receiptId: string; state: CollectionsState } | null {
  try {
    const applied = applyPaymentToState(
      getCollections(email),
      getPortfolio(email),
      input,
    );
    return {
      quotaId: applied.quotaId,
      receiptId: applied.receiptId,
      state: saveCollections(email, applied.state),
    };
  } catch {
    return null;
  }
}

export function recordPaymentsBatch(
  email: string,
  input: RecordPaymentsBatchInput,
): RecordPaymentsBatchResult {
  const payments = Array.isArray(input.payments) ? input.payments : [];
  if (payments.length === 0) throw new Error("badRequest");
  if (payments.length > MAX_PAYMENT_IMPORT_ROWS) throw new Error("tooManyRows");

  const idemKey = input.idempotencyKey?.trim() || null;
  let state = getCollections(email);
  if (idemKey) {
    const cached = state.batchIdempotency?.[idemKey];
    if (cached) {
      return {
        state,
        results: cached.results,
        imported: cached.imported,
        failed: cached.failed,
      };
    }
  }

  const portfolio = getPortfolio(email);
  const results: PaymentBatchRowResult[] = [];

  for (let index = 0; index < payments.length; index++) {
    try {
      const applied = applyPaymentToState(state, portfolio, payments[index]);
      state = applied.state;
      results.push({
        index,
        ok: true,
        receiptId: applied.receiptId,
        quotaId: applied.quotaId,
      });
    } catch (err) {
      results.push({
        index,
        ok: false,
        error: err instanceof Error ? err.message : "requestFailed",
      });
    }
  }

  const imported = results.filter((r) => r.ok).length;
  const failed = results.length - imported;
  if (idemKey) {
    const entry: PaymentBatchIdempotencyEntry = {
      results,
      imported,
      failed,
      at: new Date().toISOString(),
    };
    state = {
      ...state,
      batchIdempotency: pruneBatchIdempotency({
        ...(state.batchIdempotency ?? {}),
        [idemKey]: entry,
      }),
    };
  }
  const saved = saveCollections(email, state);
  return {
    state: saved,
    results,
    imported,
    failed,
  };
}

export function voidPaymentReceipt(
  email: string,
  input: VoidReceiptInput,
): { receiptId: string; state: CollectionsState } {
  const result = voidReceiptInState(getCollections(email), input);
  return {
    receiptId: result.receipt.id,
    state: saveCollections(email, result.state),
  };
}

export function addCharge(
  email: string,
  input: AddChargeInput,
): CollectionsState {
  const amount =
    typeof input.amount === "string"
      ? parseFloat(input.amount)
      : input.amount;
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("invalidAmount");
  }
  if (!input.ownerId) {
    throw new Error("badRequest");
  }

  const portfolio = getPortfolio(email);
  const owner = portfolio.owners.find((item) => item.id === input.ownerId);
  if (!owner) {
    throw new Error("notFound");
  }

  const kind = parseChargeKind(input.kind);
  const date = input.date?.slice(0, 10) || todayKey();
  const condominiumId =
    input.condominiumId || condominiumIdForOwner(email, owner.id);
  const description = input.description?.trim() || kind;

  const charge: AccountCharge = {
    id: crypto.randomUUID(),
    ownerId: owner.id,
    condominiumId,
    date,
    kind,
    description,
    amount,
  };

  return saveCollections(email, addChargeToState(getCollections(email), charge));
}

export function issueOrdinaryQuotas(
  email: string,
  input: IssueOrdinaryInput,
): { state: CollectionsState; result: IssueOrdinaryResult } {
  const condominiumId = input.condominiumId?.trim() ?? "";
  const monthYear = input.monthYear?.trim() ?? "";
  if (!condominiumId || !isMonthYear(monthYear)) {
    throw new Error("badRequest");
  }

  const portfolio = getPortfolio(email);
  const condo = portfolio.condominiums.find((item) => item.id === condominiumId);
  if (!condo) throw new Error("condominiumNotFound");

  const budget = pickApprovedBudget(
    budgetsForWorkspace(email),
    condominiumId,
    yearFromMonthYear(monthYear),
  );
  if (!budget) throw new Error("noApprovedBudget");

  const { rows } = previewOrdinaryMonth({
    units: portfolio.units,
    condominiumId,
    totalPermillage: condo.totalPermillage || 1000,
    budget,
  });
  if (rows.length === 0) throw new Error("noBilledOwners");

  const current = getCollections(email);
  const applied = applyOrdinaryRun(
    current.quotas,
    rows,
    condominiumId,
    monthYear,
  );
  if (applied.issued === 0) throw new Error("alreadyIssued");

  const state = saveCollections(email, { ...current, quotas: applied.quotas });
  return {
    state,
    result: {
      issued: applied.issued,
      skipped: applied.skipped,
      monthYear,
    },
  };
}

/** Append a certidão to collections in memory (caller persists). */
export function appendCertificate(
  state: CollectionsState,
  input: {
    owner: Owner;
    portfolio: ReturnType<typeof getPortfolio>;
    condominiumId: string;
    asOfDate: string;
  },
): { state: CollectionsState; view: CertificateView } {
  const year = yearFromDate(input.asOfDate);
  const sequenced = nextSequence(state.certificateSeqByYear, year);
  const draft = {
    id: crypto.randomUUID(),
    ownerId: input.owner.id,
    condominiumId: input.condominiumId,
    issuedAt: new Date().toISOString(),
    asOfDate: input.asOfDate,
    year,
    sequence: sequenced.sequence,
    number: formatCertificateNumber(year, sequenced.sequence),
    totalDue: 0,
  };
  const view = buildCertificateView(draft, {
    owner: input.owner,
    units: input.portfolio.units,
    condominiums: input.portfolio.condominiums,
    organization: input.portfolio.organization,
    quotas: state.quotas,
    charges: state.charges,
    receipts: state.receipts,
  });
  const certificate = { ...draft, totalDue: view.totalDue };
  return {
    state: {
      ...state,
      certificates: [...state.certificates, certificate],
      certificateSeqByYear: sequenced.seqByYear,
    },
    view: { ...view, certificate },
  };
}

export function issueCertificate(
  email: string,
  input: IssueCertificateInput,
) {
  if (!input.ownerId) {
    throw new Error("badRequest");
  }
  const portfolio = getPortfolio(email);
  const owner = portfolio.owners.find((item) => item.id === input.ownerId);
  if (!owner) {
    throw new Error("notFound");
  }

  const asOfDate = input.asOfDate?.slice(0, 10) || todayKey();
  const condominiumId =
    input.condominiumId || condominiumIdForOwner(email, owner.id);
  const appended = appendCertificate(getCollections(email), {
    owner,
    portfolio,
    condominiumId,
    asOfDate,
  });
  return { state: saveCollections(email, appended.state), view: appended.view };
}

function persistAgreementResult<T extends { state: CollectionsState }>(
  email: string,
  result: T,
): T {
  return { ...result, state: saveCollections(email, result.state) };
}

function ownerAndCondo(
  email: string,
  ownerId: string,
  condominiumId?: string,
) {
  const portfolio = getPortfolio(email);
  const owner = portfolio.owners.find((item) => item.id === ownerId);
  if (!owner) throw new Error("notFound");
  const resolved =
    condominiumId?.trim() || condominiumIdForOwner(email, owner.id);
  if (!resolved) throw new Error("condominiumNotFound");
  return { owner, condominiumId: resolved };
}

export function createPaymentAgreement(
  email: string,
  input: CreateAgreementInput,
) {
  if (!input.ownerId) throw new Error("badRequest");
  const { condominiumId } = ownerAndCondo(
    email,
    input.ownerId,
    input.condominiumId,
  );
  return persistAgreementResult(
    email,
    createAgreementInState(getCollections(email), {
      ...input,
      condominiumId,
    }),
  );
}

export function payAgreementInstallment(
  email: string,
  input: PayInstallmentInput,
) {
  if (!input.agreementId || !input.installmentId) throw new Error("badRequest");
  return persistAgreementResult(
    email,
    payInstallmentInState(getCollections(email), input),
  );
}

export function defaultPaymentAgreement(email: string, agreementId: string) {
  if (!agreementId) throw new Error("badRequest");
  return persistAgreementResult(
    email,
    defaultAgreementInState(getCollections(email), agreementId),
  );
}

export function cancelPaymentAgreement(email: string, agreementId: string) {
  if (!agreementId) throw new Error("badRequest");
  return persistAgreementResult(
    email,
    cancelAgreementInState(getCollections(email), agreementId),
  );
}
