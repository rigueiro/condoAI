import { describe, expect, it } from "vitest";
import {
  exerciseCloseBlocking,
  exerciseCloseChecklist,
  snapshotFromPrestacao,
} from "./exercise-close";
import { EMPTY_FINANCE } from "./types";
import type { PrestacaoReport } from "@/lib/reports/types";

const prestacao = {
  condominiumId: "c1",
  condominiumName: "Sol",
  year: 2025,
  budgetStatus: "approved",
  ordinary: [],
  ordinaryTotal: 12000,
  reserveFund: 1200,
  minimumReserve: 1200,
  collectable: 13200,
  expensesByCategory: [],
  expenseTotal: 11000,
  variance: 1000,
  bankAccounts: [],
  bankTotal: 5000,
  extraordinary: [],
  extraordinaryTotal: 0,
  quotas: {
    paid: 10,
    pending: 0,
    overdue: 0,
    paidAmount: 10000,
    outstandingAmount: 0,
  },
} as PrestacaoReport;

describe("exerciseCloseChecklist", () => {
  it("requires approved budget and billed months", () => {
    const finance = {
      ...EMPTY_FINANCE,
      budgets: [
        {
          id: "b1",
          condominiumId: "c1",
          year: 2025,
          valuesByCategory: { cleaning: 10800 },
          reserveFund: 1200,
          status: "approved" as const,
        },
      ],
    };
    const items = exerciseCloseChecklist({
      finance,
      condominiumId: "c1",
      year: 2025,
      units: [
        {
          id: "u1",
          condominiumId: "c1",
          label: "A",
          floor: "1",
          permillage: 500,
          type: "apartment",
          areaSqm: 80,
          occupancies: [{ ownerId: "o1", role: "owner" }],
        },
      ],
      quotas: Array.from({ length: 12 }, (_, index) => ({
        id: `q${index}`,
        ownerId: "o1",
        monthYear: `2025-${String(index + 1).padStart(2, "0")}`,
        amount: 100,
        status: "paid" as const,
        paymentDate: "2025-01-10",
      })),
      prestacao,
    });

    expect(items.find((row) => row.id === "approvedBudget")?.ok).toBe(true);
    expect(items.find((row) => row.id === "reserveMet")?.ok).toBe(true);
    expect(items.find((row) => row.id === "monthsBilled")?.ok).toBe(true);
    expect(items.find((row) => row.id === "collectionsSettled")?.ok).toBe(true);
    expect(exerciseCloseBlocking(items, false)).toBe(false);
    expect(snapshotFromPrestacao(prestacao).expenseTotal).toBe(11000);
  });

  it("blocks close when outstanding unless acknowledged", () => {
    const year = new Date().getFullYear();
    const month = String(new Date().getMonth() + 1).padStart(2, "0");
    const items = exerciseCloseChecklist({
      finance: {
        ...EMPTY_FINANCE,
        budgets: [
          {
            id: "b1",
            condominiumId: "c1",
            year,
            valuesByCategory: { cleaning: 10800 },
            reserveFund: 1200,
            status: "approved",
          },
        ],
      },
      condominiumId: "c1",
      year,
      units: [
        {
          id: "u1",
          condominiumId: "c1",
          label: "A",
          floor: "1",
          permillage: 500,
          type: "apartment",
          areaSqm: 80,
          occupancies: [{ ownerId: "o1", role: "owner" }],
        },
      ],
      quotas: [
        {
          id: "q1",
          ownerId: "o1",
          monthYear: `${year}-${month}`,
          amount: 100,
          status: "overdue",
          paymentDate: null,
        },
      ],
      prestacao: {
        ...prestacao,
        year,
        quotas: {
          ...prestacao.quotas,
          overdue: 1,
          outstandingAmount: 100,
        },
      },
    });

    expect(items.find((row) => row.id === "monthsBilled")?.ok).toBe(true);
    expect(items.find((row) => row.id === "collectionsSettled")?.ok).toBe(false);
    expect(exerciseCloseBlocking(items, false)).toBe(true);
    expect(exerciseCloseBlocking(items, true)).toBe(false);
  });
});
