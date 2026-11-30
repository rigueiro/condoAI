import { describe, expect, it } from "vitest";
import {
  mockAnnualBudgets,
  mockBankAccounts,
  mockExpenses,
  mockExtraordinaryQuotas,
  mockQuotaPayments,
  mockUnits,
} from "@/fixtures/domain";
import { mockWorksState } from "@/fixtures/works";
import type { AnnualBudget, Expense, QuotaPayment, Unit } from "@/types";
import type { ExtraordinaryQuota } from "./types";
import { buildExerciseReading } from "./exercise";

const NOW = new Date(2026, 10, 30);

const condo = "1";

function reading(overrides: {
  budgets?: AnnualBudget[];
  expenses?: Expense[];
  quotas?: QuotaPayment[];
  units?: Unit[];
  extraordinaryQuotas?: ExtraordinaryQuota[];
  works?: { condominiumId: string; title: string; status: "in_progress" | "approved"; updatedAt: string }[];
  year?: number;
}) {
  return buildExerciseReading({
    condominiumId: condo,
    year: overrides.year ?? 2026,
    now: NOW,
    budgets: overrides.budgets ?? [],
    expenses: overrides.expenses ?? [],
    quotas: overrides.quotas ?? [],
    units: overrides.units ?? [],
    extraordinaryQuotas: overrides.extraordinaryQuotas ?? [],
    works: overrides.works ?? [],
  });
}

describe("buildExerciseReading", () => {
  it("reads Jardins da Amoreira in November 2026 as behind on collection, with the roof work in progress", () => {
    const result = buildExerciseReading({
      condominiumId: "1",
      year: 2026,
      now: NOW,
      budgets: mockAnnualBudgets,
      expenses: mockExpenses,
      quotas: mockQuotaPayments,
      units: mockUnits,
      extraordinaryQuotas: mockExtraordinaryQuotas(),
      works: mockWorksState().projects,
    });

    expect(result.verdict).toBe("collectionLate");
    expect(result.budgetStatus).toBe("approved");
    expect(result.collectionRate).toBeLessThan(90);
    expect(result.collectionRate).toBeGreaterThan(0);
    expect(result.spendPace).toBeGreaterThan(0.8);
    expect(result.spendPace).toBeLessThanOrEqual(1.1);
    expect(result.extra).toEqual({
      kind: "work",
      title: "Impermeabilização da cobertura",
    });
  });

  it("ignores quotas that are not due yet and expenses from another condominium", () => {
    const result = reading({
      budgets: [
        {
          id: "b",
          condominiumId: condo,
          year: 2026,
          valuesByCategory: { cleaning: 12_000 },
          reserveFund: 1_200,
          status: "approved",
        },
      ],
      expenses: [
        {
          id: "here",
          condominiumId: condo,
          date: "2026-03-01",
          amount: 1_000,
          category: "cleaning",
          vendorId: null,
          supplier: "A",
          invoice: null,
        },
        {
          id: "elsewhere",
          condominiumId: "2",
          date: "2026-03-01",
          amount: 9_000,
          category: "cleaning",
          vendorId: null,
          supplier: "B",
          invoice: null,
        },
      ],
      quotas: [
        {
          id: "due",
          ownerId: "1",
          monthYear: "2026-01",
          amount: 100,
          status: "paid",
          paymentDate: "2026-01-05",
        },
        {
          id: "future",
          ownerId: "1",
          monthYear: "2026-12",
          amount: 100,
          status: "pending",
          paymentDate: null,
        },
      ],
      units: [
        {
          id: "u",
          condominiumId: condo,
          label: "A",
          floor: "1",
          permillage: 10,
          type: "apartment",
          areaSqm: 50,
          occupancies: [{ ownerId: "1", role: "owner" }],
        },
      ],
    });

    expect(result.expenseTotal).toBe(1_000);
    expect(result.dueAmount).toBe(100);
    expect(result.paidAmount).toBe(100);
    expect(result.collectionRate).toBe(100);
    expect(result.verdict).toBe("onTrack");
  });

  it("says the building is behind when less than 90% of due quotas are paid", () => {
    const result = reading({
      budgets: [
        {
          id: "b",
          condominiumId: condo,
          year: 2026,
          valuesByCategory: { cleaning: 12_000 },
          reserveFund: 0,
          status: "approved",
        },
      ],
      quotas: [
        {
          id: "paid",
          ownerId: "1",
          monthYear: "2026-01",
          amount: 80,
          status: "paid",
          paymentDate: "2026-01-05",
        },
        {
          id: "late",
          ownerId: "1",
          monthYear: "2026-02",
          amount: 20,
          status: "overdue",
          paymentDate: null,
        },
      ],
      units: [
        {
          id: "u",
          condominiumId: condo,
          label: "A",
          floor: "1",
          permillage: 10,
          type: "apartment",
          areaSqm: 50,
          occupancies: [{ ownerId: "1", role: "owner" }],
        },
      ],
    });

    expect(result.collectionRate).toBe(80);
    expect(result.verdict).toBe("collectionLate");
  });

  it("says spending is ahead when the year-to-date total beats the calendar pace", () => {
    const result = reading({
      budgets: [
        {
          id: "b",
          condominiumId: condo,
          year: 2026,
          valuesByCategory: { cleaning: 12_000 },
          reserveFund: 0,
          status: "approved",
        },
      ],
      expenses: [
        {
          id: "big",
          condominiumId: condo,
          date: "2026-06-01",
          amount: 14_000,
          category: "cleaning",
          vendorId: null,
          supplier: "A",
          invoice: null,
        },
      ],
    });

    expect(result.expectedSpend).toBe(11_000);
    expect(result.verdict).toBe("spendingAhead");
  });

  it("says there is no approved budget even when a draft exists", () => {
    const result = reading({
      budgets: [
        {
          id: "b",
          condominiumId: condo,
          year: 2026,
          valuesByCategory: { cleaning: 1_200 },
          reserveFund: 0,
          status: "draft",
        },
      ],
    });

    expect(result.budgetStatus).toBe("draft");
    expect(result.verdict).toBe("noBudget");
  });

  it("prefers a work in progress over an extraordinary quota", () => {
    const result = reading({
      works: [
        {
          condominiumId: condo,
          title: "Cobertura",
          status: "in_progress",
          updatedAt: "2026-06-02T00:00:00.000Z",
        },
      ],
      extraordinaryQuotas: [
        {
          id: "xq",
          condominiumId: condo,
          date: "2026-06-15",
          dueDate: "2026-07-31",
          description: "Cobertura",
          totalAmount: 1000,
          ownerCount: 1,
          issuedAt: "2026-06-15T00:00:00.000Z",
          allocations: [],
        },
      ],
    });

    expect(result.extra).toEqual({ kind: "work", title: "Cobertura" });
  });

  it("mentions the extraordinary quota when nothing is in progress", () => {
    const result = reading({
      extraordinaryQuotas: [
        {
          id: "xq",
          condominiumId: condo,
          date: "2026-06-15",
          dueDate: "2026-07-31",
          description: "Fachada",
          totalAmount: 2500,
          ownerCount: 2,
          issuedAt: "2026-06-15T00:00:00.000Z",
          allocations: [],
        },
      ],
    });

    expect(result.extra).toEqual({
      kind: "extraordinary",
      description: "Fachada",
      amount: 2500,
    });
  });
});
