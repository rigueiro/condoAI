import { describe, expect, it } from "vitest";
import type { Owner, Unit } from "@/types";
import type { Portfolio } from "@/lib/portfolio/types";
import { EMPTY_COLLECTIONS } from "./types";
import {
  buildPaymentImportTemplateCsv,
  parseAmount,
  parsePaymentDate,
  normalizePaymentMethod,
  validatePaymentImportCsv,
} from "./payment-import";
import { issueReceipt } from "./receipt";

const owners: Owner[] = [
  {
    id: "o1",
    fullName: "Ana Sofia Martins",
    taxId: "111",
    contacts: { phone: "", email: "ana@example.com", mailingAddress: null },
    monthlyQuota: 100,
    documents: [],
    entryDate: "2020-01-01",
    exitDate: null,
  },
  {
    id: "o2",
    fullName: "João Pedro Fernandes",
    taxId: "222",
    contacts: { phone: "", email: "joao@example.com", mailingAddress: null },
    monthlyQuota: 90,
    documents: [],
    entryDate: "2020-01-01",
    exitDate: null,
  },
];

const units: Unit[] = [
  {
    id: "u1",
    condominiumId: "c1",
    label: "A-101",
    floor: "1",
    permillage: 50,
    type: "apartment",
    areaSqm: 80,
    occupancies: [{ ownerId: "o1", role: "owner" }],
  },
  {
    id: "u2",
    condominiumId: "c2",
    label: "B-205",
    floor: "2",
    permillage: 40,
    type: "apartment",
    areaSqm: 70,
    occupancies: [{ ownerId: "o2", role: "owner" }],
  },
];

const portfolio = {
  organization: null,
  condominiums: [
    {
      id: "c1",
      name: "Condomínio Jardins da Amoreira",
      address: "",
      totalPermillage: 1000,
      commonAreas: [],
    },
    {
      id: "c2",
      name: "Edifício Torre do Tejo",
      address: "",
      totalPermillage: 1000,
      commonAreas: [],
    },
  ],
  units,
  owners,
  onboardingStep: "complete",
} as unknown as Portfolio;

function stateWithOpenQuotas() {
  return {
    ...EMPTY_COLLECTIONS,
    quotas: [
      {
        id: "q-ana-1",
        ownerId: "o1",
        monthYear: "2026-01",
        amount: 100,
        status: "overdue" as const,
        paymentDate: null,
        paidAmount: 0,
      },
      {
        id: "q-ana-2",
        ownerId: "o1",
        monthYear: "2026-02",
        amount: 100,
        status: "pending" as const,
        paymentDate: null,
        paidAmount: 0,
      },
      {
        id: "q-joao-1",
        ownerId: "o2",
        monthYear: "2026-01",
        amount: 90,
        status: "pending" as const,
        paymentDate: null,
        paidAmount: 0,
      },
    ],
  } as import("./types").CollectionsState;
}

describe("payment import parsers", () => {
  it("parses EU and US amounts", () => {
    expect(parseAmount("85,50")).toBe(85.5);
    expect(parseAmount("1.234,56")).toBe(1234.56);
    expect(parseAmount("1,234.56")).toBe(1234.56);
    expect(parseAmount("100")).toBe(100);
  });

  it("parses ISO and EU dates", () => {
    expect(parsePaymentDate("2026-01-15")).toBe("2026-01-15");
    expect(parsePaymentDate("15/01/2026")).toBe("2026-01-15");
    expect(parsePaymentDate("bad")).toBeNull();
  });

  it("normalises payment methods", () => {
    expect(normalizePaymentMethod("Transferência")).toBe("Bank Transfer");
    expect(normalizePaymentMethod("Cash")).toBe("Cash");
    expect(normalizePaymentMethod("")).toBe("Bank Transfer");
  });
});

describe("validatePaymentImportCsv", () => {
  it("matches owners and proposes FIFO allocations", () => {
    const csv = [
      "Owner Name,Property,Unit,Amount,Payment Date,Payment Method,Notes",
      "Ana Sofia Martins,Condomínio Jardins da Amoreira,A-101,150,2026-01-15,Bank Transfer,Jan+Feb",
      "João Pedro Fernandes,Edifício Torre do Tejo,B-205,90,15/01/2026,Transferência,",
    ].join("\n");

    const result = validatePaymentImportCsv(
      csv,
      portfolio,
      stateWithOpenQuotas(),
    );
    expect(result.validRows).toBe(2);
    expect(result.invalidRows).toBe(0);
    expect(result.payments[0]?.ownerId).toBe("o1");
    expect(result.preview[0]?.allocations).toEqual([
      expect.objectContaining({ quotaId: "q-ana-1", amount: 100 }),
      expect.objectContaining({ quotaId: "q-ana-2", amount: 50 }),
    ]);
    expect(result.payments[1]?.paymentMethod).toBe("Bank Transfer");
  });

  it("simulates sequential FIFO for the same owner", () => {
    const csv = [
      "Owner Name,Unit,Amount,Payment Date,Payment Method",
      "Ana Sofia Martins,A-101,60,2026-01-10,Cash",
      "Ana Sofia Martins,A-101,50,2026-01-12,Cash",
    ].join("\n");

    const result = validatePaymentImportCsv(
      csv,
      portfolio,
      stateWithOpenQuotas(),
    );
    expect(result.validRows).toBe(2);
    expect(result.preview[0]?.allocations[0]).toEqual(
      expect.objectContaining({ quotaId: "q-ana-1", amount: 60 }),
    );
    // Second payment continues on q-ana-1 remaining 40, then q-ana-2
    expect(result.preview[1]?.allocations).toEqual([
      expect.objectContaining({ quotaId: "q-ana-1", amount: 40 }),
      expect.objectContaining({ quotaId: "q-ana-2", amount: 10 }),
    ]);
  });

  it("reports owner and amount errors", () => {
    const csv = [
      "Owner Name,Amount,Payment Date",
      "Unknown Person,50,2026-01-01",
      "Ana Sofia Martins,nope,2026-01-01",
    ].join("\n");
    const result = validatePaymentImportCsv(
      csv,
      portfolio,
      stateWithOpenQuotas(),
    );
    expect(result.validRows).toBe(0);
    expect(result.errors.map((e) => e.code)).toEqual([
      "ownerNotFound",
      "invalidAmount",
    ]);
  });

  it("builds a non-empty template", () => {
    expect(buildPaymentImportTemplateCsv()).toContain("Owner Name");
  });
});

describe("batch-style sequential apply", () => {
  it("second payment sees remaining after first issueReceipt", () => {
    let state = stateWithOpenQuotas();
    const first = issueReceipt(state, {
      ownerId: "o1",
      condominiumId: "c1",
      date: "2026-01-10",
      amount: 60,
      paymentMethod: "Cash",
      allocations: [{ target: "quota", quotaId: "q-ana-1", amount: 60 }],
    });
    state = first.state;
    expect(state.quotas.find((q) => q.id === "q-ana-1")?.status).toBe("partial");

    const second = issueReceipt(state, {
      ownerId: "o1",
      condominiumId: "c1",
      date: "2026-01-12",
      amount: 40,
      paymentMethod: "Cash",
      allocations: [{ target: "quota", quotaId: "q-ana-1", amount: 40 }],
    });
    expect(second.state.quotas.find((q) => q.id === "q-ana-1")?.status).toBe(
      "paid",
    );
  });
});
