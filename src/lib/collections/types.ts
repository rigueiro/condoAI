import type { QuotaPayment } from "@/types";

/** Extra fields captured when a manager records a payment. */
export interface PaymentDetails {
  paymentMethod?: string;
  receiptNumber?: string;
  notes?: string;
  timestamp?: string;
}

export type ChargeKind =
  | "opening"
  | "charge"
  | "credit"
  | "extraordinary"
  | "mora";

export type PaymentAgreementStatus =
  | "active"
  | "completed"
  | "defaulted"
  | "cancelled";

export type InstallmentStatus = "pending" | "paid" | "overdue";

export interface PaymentInstallment {
  id: string;
  sequence: number;
  dueDate: string;
  amount: number;
  status: InstallmentStatus;
  paidAt: string | null;
  receiptId: string | null;
}

export interface PaymentAgreement {
  id: string;
  number: string;
  ownerId: string;
  condominiumId: string;
  createdAt: string;
  startDate: string;
  status: PaymentAgreementStatus;
  principal: number;
  moraRateAnnual: number;
  moraAmount: number;
  total: number;
  installmentCount: number;
  notes: string | null;
  quotaIds: string[];
  moraChargeId: string | null;
  installments: PaymentInstallment[];
  defaultedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
}

export interface AccountCharge {
  id: string;
  ownerId: string;
  condominiumId: string;
  date: string;
  kind: ChargeKind;
  description: string;
  amount: number;
}

export type ReceiptStatus = "issued" | "voided" | "partially_voided";
export type ReceiptKind = "receipt" | "credit_note";
export type AllocationTarget =
  | "quota"
  | "charge"
  | "unapplied"
  | "agreement_installment";

export interface ReceiptAllocation {
  id: string;
  target: AllocationTarget;
  quotaId?: string | null;
  chargeId?: string | null;
  installmentId?: string | null;
  amount: number;
  label?: string | null;
}

export interface AccountReceipt {
  id: string;
  ownerId: string;
  condominiumId: string;
  kind: ReceiptKind;
  status: ReceiptStatus;
  date: string;
  amount: number;
  paymentMethod: string;
  notes: string | null;
  year: number;
  sequence: number;
  number: string;
  allocations: ReceiptAllocation[];
  /** Credit note that reverses (part of) this receipt. */
  reversesReceiptId?: string | null;
  /**
   * @deprecated Prefer allocations[0].quotaId — kept as mirror for callers.
   */
  quotaId: string | null;
  /**
   * @deprecated Prefer allocations — kept as mirror for callers.
   */
  chargeId?: string | null;
}

export interface DebtCertificate {
  id: string;
  ownerId: string;
  condominiumId: string;
  issuedAt: string;
  asOfDate: string;
  year: number;
  sequence: number;
  number: string;
  totalDue: number;
}

export type LedgerSide = "debit" | "credit";

export type LedgerMovement = {
  id: string;
  date: string;
  side: LedgerSide;
  source: "quota" | "charge" | "receipt";
  description: string;
  amount: number;
  balance: number;
  receiptNumber?: string;
  receiptId?: string;
  /** Free-text note stored on the receipt, when this row is a payment. */
  notes?: string | null;
  quotaId?: string;
  chargeId?: string;
  chargeKind?: ChargeKind;
  receiptKind?: ReceiptKind;
};

/** Cached batch import result without embedding the full ledger snapshot. */
export type PaymentBatchIdempotencyEntry = {
  results: PaymentBatchRowResult[];
  imported: number;
  failed: number;
  at: string;
};

/** Persisted bank CSV header → column index mapping. */
export type BankCsvColumnMapState = {
  date: number;
  amount: number;
  description: number;
  iban?: number | null;
  reference?: number | null;
};

export interface CollectionsState {
  quotas: QuotaPayment[];
  details: Record<string, PaymentDetails>;
  charges: AccountCharge[];
  receipts: AccountReceipt[];
  certificates: DebtCertificate[];
  agreements: PaymentAgreement[];
  receiptSeqByYear: Record<string, number>;
  creditNoteSeqByYear: Record<string, number>;
  certificateSeqByYear: Record<string, number>;
  agreementSeqByYear: Record<string, number>;
  /** Durable chase log (reminders/escalations); filtered to today in the UI. */
  contactAttempts: ContactAttempt[];
  /** Calendar day (`YYYY-MM-DD`) when the manager collections digest was sent. */
  collectionsDigestDate: string | null;
  /** Workspace-persisted payment batch idempotency keys. */
  batchIdempotency: Record<string, PaymentBatchIdempotencyEntry>;
  /** Last CSV column map used in bank statement import (workspace-scoped). */
  bankCsvColumnMap: BankCsvColumnMapState | null;
}

export const EMPTY_COLLECTIONS: CollectionsState = {
  quotas: [],
  details: {},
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

export type AllocationInput = {
  target: AllocationTarget;
  quotaId?: string | null;
  chargeId?: string | null;
  installmentId?: string | null;
  amount: number | string;
  label?: string | null;
};

export type RecordPaymentInput = {
  ownerId: string;
  amount: number | string;
  paymentMethod?: string;
  paymentDate?: string;
  notes?: string;
  /** Prefer matching a specific overdue/pending quota when known. */
  quotaId?: string;
  /** Explicit lines; when omitted the server builds FIFO from open debt. */
  allocations?: AllocationInput[];
};

export type RecordPaymentsBatchInput = {
  payments: RecordPaymentInput[];
  /** When repeated with the same key, returns the prior batch result. */
  idempotencyKey?: string;
};

export type PaymentBatchRowResult =
  | {
      index: number;
      ok: true;
      receiptId: string;
      quotaId: string | null;
    }
  | {
      index: number;
      ok: false;
      error: string;
    };

export type RecordPaymentsBatchResult = {
  state: CollectionsState;
  results: PaymentBatchRowResult[];
  imported: number;
  failed: number;
};

export type VoidReceiptInput = {
  receiptId: string;
  /** Omit or equal to receipt amount for a full void. */
  amount?: number | string;
  reason?: string;
};

export type AddChargeInput = {
  ownerId: string;
  condominiumId?: string;
  date?: string;
  kind?: string;
  description?: string;
  amount: number | string;
};

export type IssueCertificateInput = {
  ownerId: string;
  condominiumId?: string;
  asOfDate?: string;
};

export type CreateAgreementInput = {
  ownerId: string;
  condominiumId?: string;
  startDate?: string;
  installmentCount: number | string;
  includeMora?: boolean;
  moraRateAnnual?: number | string;
  notes?: string;
};

export type PayInstallmentInput = {
  agreementId: string;
  installmentId: string;
  paymentDate?: string;
  paymentMethod?: string;
  notes?: string;
};

/** Overdue row shown on the manager dashboard daily job. */
export type OverdueItem = {
  id: string;
  ownerId?: string;
  ownerName: string;
  email?: string;
  phone?: string;
  unit: string;
  property: string;
  propertyId?: string;
  amount: number;
  /** ISO date string for when the quota was due */
  dueDate: string;
  monthYear?: string;
};

export type ReminderRecipient = {
  id: string;
  email: string;
  phone: string;
  ownerName: string;
  unit: string;
  property: string;
  amount: number;
  monthYear?: string;
  /** ISO due date — used for escalation eligibility. */
  dueDate?: string;
};

export type ReminderStage = "reminder" | "escalation";

export type ContactAttempt = {
  quotaId: string;
  channel: "email" | "sms";
  stage: ReminderStage;
  at: string;
};

export type ReminderCopy = {
  subjectOne: string;
  bodyOne: (r: ReminderRecipient) => string;
  smsReminder: (r: ReminderRecipient) => string;
  escalationSubject: string;
  escalationBody: (r: ReminderRecipient) => string;
  smsEscalation: (r: ReminderRecipient) => string;
  digestSubject: (count: number) => string;
  digestBody: (recipients: ReminderRecipient[]) => string;
};
