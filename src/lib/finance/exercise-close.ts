import type { QuotaPayment, Unit } from "@/types";
import { pickApprovedBudget } from "@/lib/reports/budget";
import { summarizeBudget } from "./budget";
import type {
  ClosedExercise,
  ClosedExerciseSnapshot,
  FinanceState,
} from "./types";
import { findClosedExercise } from "./storage";
import type { PrestacaoReport } from "@/lib/reports/types";

export type ExerciseCloseItemId =
  | "approvedBudget"
  | "reserveMet"
  | "monthsBilled"
  | "collectionsSettled";

export type ExerciseCloseItem = {
  id: ExerciseCloseItemId;
  ok: boolean;
};

function ownerIdsForCondo(units: Unit[], condominiumId: string): Set<string> {
  const ids = new Set<string>();
  for (const unit of units) {
    if (unit.condominiumId !== condominiumId) continue;
    for (const occupancy of unit.occupancies ?? []) {
      if (occupancy.role === "owner") ids.add(occupancy.ownerId);
    }
  }
  return ids;
}

function billedMonthCount(
  quotas: QuotaPayment[],
  ownerIds: Set<string>,
  year: number,
): number {
  const months = new Set<string>();
  const prefix = `${year}-`;
  for (const quota of quotas) {
    if (!ownerIds.has(quota.ownerId)) continue;
    if (!quota.monthYear.startsWith(prefix)) continue;
    months.add(quota.monthYear);
  }
  return months.size;
}

/** Pre-close checklist for locking an accounting year. */
export function exerciseCloseChecklist(input: {
  finance: FinanceState;
  condominiumId: string;
  year: number;
  units: Unit[];
  quotas: QuotaPayment[];
  prestacao: PrestacaoReport | null;
}): ExerciseCloseItem[] {
  const budget = pickApprovedBudget(
    input.finance.budgets,
    input.condominiumId,
    input.year,
  );
  const summary = budget ? summarizeBudget(budget) : null;
  const owners = ownerIdsForCondo(input.units, input.condominiumId);
  const months = billedMonthCount(input.quotas, owners, input.year);
  const requiredMonths = input.year < new Date().getFullYear() ? 12 : 1;
  const outstanding = input.prestacao?.quotas.outstandingAmount ?? 0;

  return [
    { id: "approvedBudget", ok: Boolean(budget) },
    {
      id: "reserveMet",
      ok: Boolean(
        summary && summary.reserveFund + 0.005 >= summary.minimumReserve,
      ),
    },
    { id: "monthsBilled", ok: months >= requiredMonths },
    { id: "collectionsSettled", ok: outstanding <= 0.005 },
  ];
}

export function exerciseCloseBlocking(
  items: ExerciseCloseItem[],
  acknowledgeOutstanding: boolean,
): boolean {
  const required = items.filter((item) => item.id !== "collectionsSettled");
  if (required.some((item) => !item.ok)) return true;
  const settled = items.find((item) => item.id === "collectionsSettled");
  if (settled?.ok) return false;
  return !acknowledgeOutstanding;
}

export function snapshotFromPrestacao(
  report: PrestacaoReport,
): ClosedExerciseSnapshot {
  return {
    ordinaryTotal: report.ordinaryTotal,
    expenseTotal: report.expenseTotal,
    variance: report.variance,
    bankTotal: report.bankTotal,
    quotasOutstanding: report.quotas.outstandingAmount,
  };
}

export function closedExerciseFor(
  finance: FinanceState,
  condominiumId: string,
  year: number,
): ClosedExercise | undefined {
  return findClosedExercise(finance, condominiumId, year);
}
