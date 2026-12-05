import type { Owner } from "@/types";
import type { Portfolio } from "@/lib/portfolio/types";
import { occupanciesForOwner } from "@/lib/portfolio/occupancy";
import { roundCurrency } from "@/lib/quota";
import { fifoAllocations } from "./receipt";
import type {
  AllocationInput,
  CollectionsState,
  RecordPaymentInput,
} from "./types";

export const PAYMENT_CSV_HEADERS = [
  "Owner Name",
  "Property",
  "Unit",
  "Amount",
  "Payment Date",
  "Payment Method",
  "Notes",
] as const;

/** Canonical field keys after header normalisation. */
type FieldKey =
  | "ownerName"
  | "property"
  | "unit"
  | "amount"
  | "paymentDate"
  | "paymentMethod"
  | "notes";

const HEADER_ALIASES: Record<string, FieldKey> = {
  "owner name": "ownerName",
  ownername: "ownerName",
  owner: "ownerName",
  nome: "ownerName",
  "nome do proprietário": "ownerName",
  "nome do proprietario": "ownerName",
  property: "property",
  condominium: "property",
  condomínio: "property",
  condominio: "property",
  unit: "unit",
  fraction: "unit",
  fração: "unit",
  fracção: "unit",
  fracao: "unit",
  amount: "amount",
  valor: "amount",
  "payment date": "paymentDate",
  date: "paymentDate",
  data: "paymentDate",
  "data de pagamento": "paymentDate",
  "payment method": "paymentMethod",
  method: "paymentMethod",
  método: "paymentMethod",
  metodo: "paymentMethod",
  "método de pagamento": "paymentMethod",
  "metodo de pagamento": "paymentMethod",
  notes: "notes",
  notas: "notes",
};

const METHOD_ALIASES: Record<string, string> = {
  "bank transfer": "Bank Transfer",
  transfer: "Bank Transfer",
  transferência: "Bank Transfer",
  transferencia: "Bank Transfer",
  "credit card": "Credit Card",
  card: "Credit Card",
  cartão: "Credit Card",
  cartao: "Credit Card",
  check: "Check",
  cheque: "Check",
  cash: "Cash",
  numerário: "Cash",
  numerario: "Cash",
  dinheiro: "Cash",
  online: "Online Payment",
  "online payment": "Online Payment",
  mbway: "Online Payment",
  "mb way": "Online Payment",
};

export type PaymentImportErrorCode =
  | "emptyFile"
  | "missingHeaders"
  | "ownerRequired"
  | "ownerNotFound"
  | "ambiguousOwner"
  | "unitNotFound"
  | "invalidAmount"
  | "invalidDate"
  | "invalidMethod";

export type PaymentImportRowPreview = {
  row: number;
  ownerId: string;
  ownerName: string;
  property: string;
  unit: string;
  amount: number;
  date: string;
  method: string;
  notes: string;
  allocationSummary: string;
  allocations: AllocationInput[];
  payment: RecordPaymentInput;
};

export type PaymentImportValidation = {
  totalRows: number;
  validRows: number;
  invalidRows: number;
  errors: { row: number; field: string; code: PaymentImportErrorCode }[];
  preview: PaymentImportRowPreview[];
  payments: RecordPaymentInput[];
};

function splitCsvLine(line: string): string[] {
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
    if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

export function parseCsvText(text: string): string[][] {
  return text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map(splitCsvLine);
}

function normHeader(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

function mapHeaders(cells: string[]): Partial<Record<FieldKey, number>> {
  const map: Partial<Record<FieldKey, number>> = {};
  cells.forEach((cell, index) => {
    const key = HEADER_ALIASES[normHeader(cell)];
    if (key && map[key] == null) map[key] = index;
  });
  return map;
}

export function parseAmount(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return NaN;
  // 1.234,56 or 1234,56 → EU
  if (/^\d{1,3}(\.\d{3})*,\d+$/.test(trimmed) || /^\d+,\d+$/.test(trimmed)) {
    return parseFloat(trimmed.replace(/\./g, "").replace(",", "."));
  }
  // 1,234.56 US
  if (/^\d{1,3}(,\d{3})*\.\d+$/.test(trimmed)) {
    return parseFloat(trimmed.replace(/,/g, ""));
  }
  return parseFloat(trimmed.replace(",", "."));
}

export function parsePaymentDate(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const eu = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (eu) {
    const day = eu[1].padStart(2, "0");
    const month = eu[2].padStart(2, "0");
    return `${eu[3]}-${month}-${day}`;
  }
  const dash = value.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (dash) {
    const day = dash[1].padStart(2, "0");
    const month = dash[2].padStart(2, "0");
    return `${dash[3]}-${month}-${day}`;
  }
  return null;
}

export function normalizePaymentMethod(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "Bank Transfer";
  const alias = METHOD_ALIASES[normHeader(trimmed)];
  if (alias) return alias;
  // Already a stored English code
  if (
    trimmed === "Bank Transfer" ||
    trimmed === "Credit Card" ||
    trimmed === "Check" ||
    trimmed === "Cash" ||
    trimmed === "Online" ||
    trimmed === "Online Payment"
  ) {
    return trimmed === "Online" ? "Online Payment" : trimmed;
  }
  return trimmed;
}

function cell(
  row: string[],
  headers: Partial<Record<FieldKey, number>>,
  key: FieldKey,
): string {
  const index = headers[key];
  if (index == null) return "";
  return row[index]?.trim() ?? "";
}

type OwnerCandidate = {
  owner: Owner;
  unitLabels: string[];
  condominiumNames: string[];
};

function buildOwnerIndex(portfolio: Portfolio): OwnerCandidate[] {
  const condoById = new Map(
    portfolio.condominiums.map((c) => [c.id, c.name] as const),
  );
  return portfolio.owners.map((owner) => {
    const links = occupanciesForOwner(portfolio.units, owner.id);
    return {
      owner,
      unitLabels: links.map((l) => l.unit.label),
      condominiumNames: [
        ...new Set(
          links
            .map((l) => condoById.get(l.unit.condominiumId) ?? "")
            .filter(Boolean),
        ),
      ],
    };
  });
}

function resolveOwner(
  candidates: OwnerCandidate[],
  ownerName: string,
  unit: string,
  property: string,
):
  | { ok: true; owner: Owner; unitLabel: string; propertyName: string }
  | { ok: false; code: PaymentImportErrorCode; field: string } {
  const nameKey = ownerName.trim().toLowerCase();
  if (!nameKey) {
    return { ok: false, code: "ownerRequired", field: "ownerName" };
  }

  const byName = candidates.filter(
    (c) => c.owner.fullName.trim().toLowerCase() === nameKey,
  );
  if (byName.length === 0) {
    return { ok: false, code: "ownerNotFound", field: "ownerName" };
  }

  const unitKey = unit.trim().toLowerCase();
  const propertyKey = property.trim().toLowerCase();

  let matched = byName;
  if (unitKey) {
    const withUnit = matched.filter((c) =>
      c.unitLabels.some((label) => label.toLowerCase() === unitKey),
    );
    if (withUnit.length === 0) {
      return { ok: false, code: "unitNotFound", field: "unit" };
    }
    matched = withUnit;
  }

  if (propertyKey) {
    const withProperty = matched.filter((c) =>
      c.condominiumNames.some((name) => name.toLowerCase() === propertyKey),
    );
    if (withProperty.length > 0) matched = withProperty;
  }

  if (matched.length > 1 && !unitKey) {
    return { ok: false, code: "ambiguousOwner", field: "ownerName" };
  }
  if (matched.length > 1) {
    return { ok: false, code: "ambiguousOwner", field: "unit" };
  }

  const hit = matched[0];
  const unitLabel =
    (unitKey
      ? hit.unitLabels.find((label) => label.toLowerCase() === unitKey)
      : hit.unitLabels[0]) ?? hit.unitLabels[0] ?? "";
  const propertyName =
    (propertyKey
      ? hit.condominiumNames.find((name) => name.toLowerCase() === propertyKey)
      : hit.condominiumNames[0]) ?? hit.condominiumNames[0] ?? "";

  return {
    ok: true,
    owner: hit.owner,
    unitLabel,
    propertyName,
  };
}

function allocationSummary(allocations: AllocationInput[]): string {
  const quotas = allocations.filter((a) => a.target === "quota").length;
  const charges = allocations.filter((a) => a.target === "charge").length;
  const unapplied = allocations
    .filter((a) => a.target === "unapplied")
    .reduce((sum, a) => sum + Number(a.amount), 0);
  const parts: string[] = [];
  if (quotas) parts.push(`${quotas}q`);
  if (charges) parts.push(`${charges}c`);
  if (unapplied > 0.005) parts.push(`u:${roundCurrency(unapplied)}`);
  return parts.join(" ") || "—";
}

/**
 * Parse + match a payments CSV against the current portfolio and collections
 * (FIFO allocation preview; does not mutate state).
 */
export function validatePaymentImportCsv(
  text: string,
  portfolio: Portfolio,
  state: CollectionsState,
): PaymentImportValidation {
  const rows = parseCsvText(text);
  if (rows.length < 2) {
    return {
      totalRows: 0,
      validRows: 0,
      invalidRows: 0,
      errors: [{ row: 0, field: "file", code: "emptyFile" }],
      preview: [],
      payments: [],
    };
  }

  const headers = mapHeaders(rows[0]);
  if (
    headers.ownerName == null ||
    headers.amount == null ||
    headers.paymentDate == null
  ) {
    return {
      totalRows: 0,
      validRows: 0,
      invalidRows: 0,
      errors: [{ row: 0, field: "file", code: "missingHeaders" }],
      preview: [],
      payments: [],
    };
  }

  const candidates = buildOwnerIndex(portfolio);
  // Simulate sequential FIFO so later rows for the same owner see remaining.
  let working: CollectionsState = {
    ...state,
    quotas: state.quotas.map((q) => ({ ...q })),
  };

  const errors: PaymentImportValidation["errors"] = [];
  const preview: PaymentImportRowPreview[] = [];
  const payments: RecordPaymentInput[] = [];

  for (let i = 1; i < rows.length; i++) {
    const rowNumber = i + 1; // 1-based spreadsheet row (header = 1)
    const raw = rows[i];
    const ownerName = cell(raw, headers, "ownerName");
    const property = cell(raw, headers, "property");
    const unit = cell(raw, headers, "unit");
    const amountRaw = cell(raw, headers, "amount");
    const dateRaw = cell(raw, headers, "paymentDate");
    const methodRaw = cell(raw, headers, "paymentMethod");
    const notes = cell(raw, headers, "notes");

    const amount = parseAmount(amountRaw);
    if (!Number.isFinite(amount) || amount <= 0) {
      errors.push({ row: rowNumber, field: "amount", code: "invalidAmount" });
      continue;
    }

    const date = parsePaymentDate(dateRaw);
    if (!date) {
      errors.push({ row: rowNumber, field: "paymentDate", code: "invalidDate" });
      continue;
    }

    const resolved = resolveOwner(candidates, ownerName, unit, property);
    if (!resolved.ok) {
      errors.push({
        row: rowNumber,
        field: resolved.field,
        code: resolved.code,
      });
      continue;
    }

    const method = normalizePaymentMethod(methodRaw);
    const allocations = fifoAllocations(
      working,
      resolved.owner.id,
      roundCurrency(amount),
    );

    const payment: RecordPaymentInput = {
      ownerId: resolved.owner.id,
      amount: roundCurrency(amount),
      paymentDate: date,
      paymentMethod: method,
      notes: notes || undefined,
      allocations,
    };

    // Advance working quotas for subsequent FIFO preview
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
          const status =
            paid + 0.005 >= q.amount
              ? ("paid" as const)
              : paid > 0.005
                ? ("partial" as const)
                : q.status;
          return {
            ...q,
            paidAmount: Math.min(q.amount, paid),
            status,
            paymentDate: status === "paid" || status === "partial" ? date : null,
          };
        }),
      };
    }

    payments.push(payment);
    preview.push({
      row: rowNumber,
      ownerId: resolved.owner.id,
      ownerName: resolved.owner.fullName,
      property: resolved.propertyName || property,
      unit: resolved.unitLabel || unit,
      amount: roundCurrency(amount),
      date,
      method,
      notes,
      allocationSummary: allocationSummary(allocations),
      allocations,
      payment,
    });
  }

  const validRows = payments.length;
  const totalRows = rows.length - 1;
  return {
    totalRows,
    validRows,
    invalidRows: totalRows - validRows,
    errors,
    preview,
    payments,
  };
}

export function buildPaymentImportTemplateCsv(): string {
  const header = PAYMENT_CSV_HEADERS.join(",");
  const sample = [
    '"Ana Sofia Martins","Condomínio Jardins da Amoreira","A-101",85.50,2026-01-15,"Bank Transfer","Quota janeiro"',
    '"João Pedro Fernandes","Edifício Torre do Tejo","B-205",90.00,15/01/2026,"Transferência",',
  ].join("\n");
  return `${header}\n${sample}\n`;
}

export const MAX_PAYMENT_IMPORT_ROWS = 500;
