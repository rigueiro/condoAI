import type { AnnualBudget, Expense, QuotaPayment, Unit } from "@/types";
import { monthYearFromDate } from "@/lib/collections/dates";
import { roundCurrency } from "@/lib/quota";
import { pickBudget } from "@/lib/reports/budget";
import type { WorksProject } from "@/lib/works/types";
import { summarizeBudget } from "./budget";
import type { ExtraordinaryQuota } from "./types";

/** Collected share of quotas already due, below which the building is behind. */
export const COLLECTION_ON_TRACK = 90;

/** Spend / pace above this means the year is running ahead of the budget. */
export const SPEND_AHEAD_RATIO = 1.1;

export type ExerciseVerdict =
  | "noBudget"
  | "onTrack"
  | "collectionLate"
  | "spendingAhead";

export type ExerciseExtra =
  | { kind: "work"; title: string }
  | { kind: "extraordinary"; description: string; amount: number };

export type ExerciseReading = {
  year: number;
  budgetStatus: "draft" | "approved" | null;
  ordinaryTotal: number;
  expenseTotal: number;
  /** Ordinary budget × the fraction of the year already elapsed. */
  expectedSpend: number;
  /** `expenseTotal / expectedSpend`. Null when there is nothing to compare. */
  spendPace: number | null;
  /** 0–100. Null when no quota for this year is due yet. */
  collectionRate: number | null;
  dueAmount: number;
  paidAmount: number;
  verdict: ExerciseVerdict;
  extra: ExerciseExtra | null;
};

function yearFraction(year: number, now: Date): number {
  const current = now.getFullYear();
  if (year < current) return 1;
  if (year > current) return 0;
  return (now.getMonth() + 1) / 12;
}

/** Last `YYYY-MM` that counts as due. Null when the year has not started. */
function dueThrough(year: number, now: Date): string | null {
  const current = now.getFullYear();
  if (year > current) return null;
  if (year < current) return `${year}-12`;
  return monthYearFromDate(now);
}

function yearOf(value: Date | string): number {
  const year = Number(String(value).slice(0, 4));
  return Number.isFinite(year) ? year : 0;
}

function billedOwnerIds(units: Unit[], condominiumId: string): Set<string> {
  const ids = new Set<string>();
  for (const unit of units) {
    if (unit.condominiumId !== condominiumId) continue;
    for (const occupancy of unit.occupancies ?? []) {
      if (occupancy.role === "owner") ids.add(occupancy.ownerId);
    }
  }
  return ids;
}

function collectionForYear(
  quotas: QuotaPayment[],
  ownerIds: Set<string>,
  year: number,
  through: string | null,
): { dueAmount: number; paidAmount: number; collectionRate: number | null } {
  if (!through) {
    return { dueAmount: 0, paidAmount: 0, collectionRate: null };
  }
  const prefix = `${year}-`;
  let dueAmount = 0;
  let paidAmount = 0;
  for (const quota of quotas) {
    if (!ownerIds.has(quota.ownerId)) continue;
    if (!quota.monthYear.startsWith(prefix) || quota.monthYear > through) continue;
    dueAmount += quota.amount;
    if (quota.status === "paid") paidAmount += quota.amount;
  }
  dueAmount = roundCurrency(dueAmount);
  paidAmount = roundCurrency(paidAmount);
  return {
    dueAmount,
    paidAmount,
    collectionRate: dueAmount > 0 ? (paidAmount / dueAmount) * 100 : null,
  };
}

function extraForYear(
  condominiumId: string,
  year: number,
  works: Pick<WorksProject, "condominiumId" | "title" | "status" | "updatedAt">[],
  extraordinaryQuotas: ExtraordinaryQuota[],
): ExerciseExtra | null {
  const work = works
    .filter(
      (project) =>
        project.condominiumId === condominiumId &&
        project.status === "in_progress",
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  if (work) return { kind: "work", title: work.title };

  const quota = extraordinaryQuotas
    .filter(
      (item) =>
        item.condominiumId === condominiumId && yearOf(item.date) === year,
    )
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!quota) return null;
  return {
    kind: "extraordinary",
    description: quota.description,
    amount: quota.totalAmount,
  };
}

function verdictFor(input: {
  budgetStatus: ExerciseReading["budgetStatus"];
  spendPace: number | null;
  collectionRate: number | null;
}): ExerciseVerdict {
  if (input.budgetStatus !== "approved") return "noBudget";
  if (input.spendPace != null && input.spendPace > SPEND_AHEAD_RATIO) {
    return "spendingAhead";
  }
  if (
    input.collectionRate != null &&
    input.collectionRate < COLLECTION_ON_TRACK
  ) {
    return "collectionLate";
  }
  return "onTrack";
}

/** High-level reading of one condominium's management year. No names, no bank details. */
export function buildExerciseReading(input: {
  condominiumId: string;
  year: number;
  now?: Date;
  budgets: AnnualBudget[];
  expenses: Expense[];
  quotas: QuotaPayment[];
  units: Unit[];
  extraordinaryQuotas: ExtraordinaryQuota[];
  works: Pick<WorksProject, "condominiumId" | "title" | "status" | "updatedAt">[];
}): ExerciseReading {
  const now = input.now ?? new Date();
  const budget = pickBudget(input.budgets, input.condominiumId, input.year);
  const summary = summarizeBudget(
    budget ?? { valuesByCategory: {}, reserveFund: 0 },
  );
  const expenseTotal = roundCurrency(
    input.expenses.reduce((sum, expense) => {
      if (expense.condominiumId !== input.condominiumId) return sum;
      if (yearOf(expense.date) !== input.year) return sum;
      return sum + expense.amount;
    }, 0),
  );
  const expectedSpend = roundCurrency(
    summary.ordinaryTotal * yearFraction(input.year, now),
  );
  const spendPace = expectedSpend > 0 ? expenseTotal / expectedSpend : null;
  const collection = collectionForYear(
    input.quotas,
    billedOwnerIds(input.units, input.condominiumId),
    input.year,
    dueThrough(input.year, now),
  );
  const budgetStatus = budget?.status ?? null;

  return {
    year: input.year,
    budgetStatus,
    ordinaryTotal: summary.ordinaryTotal,
    expenseTotal,
    expectedSpend,
    spendPace,
    collectionRate: collection.collectionRate,
    dueAmount: collection.dueAmount,
    paidAmount: collection.paidAmount,
    verdict: verdictFor({
      budgetStatus,
      spendPace,
      collectionRate: collection.collectionRate,
    }),
    extra: extraForYear(
      input.condominiumId,
      input.year,
      input.works,
      input.extraordinaryQuotas,
    ),
  };
}
