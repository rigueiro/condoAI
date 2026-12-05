import type { QuotaPayment } from "@/types";
import { monthYearFromDate } from "./dates";

/** The slice of a quota an owner needs to see how far along the year is. */
export type OwnerQuota = Pick<
  QuotaPayment,
  "monthYear" | "amount" | "status" | "paidAmount"
>;

/**
 * - `paid`: settled
 * - `overdue`: past its due date and unpaid
 * - `due`: issued for this month (or an earlier one) and still open
 * - `upcoming`: issued for a future month
 * - `none`: no quota issued for that month
 */
export type QuotaMonthState = "paid" | "overdue" | "due" | "upcoming" | "none";

export type QuotaMonth = {
  /** 1–12 */
  month: number;
  state: QuotaMonthState;
  amount: number;
};

export type QuotaYearProgress = {
  year: number;
  months: QuotaMonth[];
  /** Quotas issued for the year. */
  total: number;
  paid: number;
  /** Issued and not yet paid (overdue + due + upcoming). */
  left: number;
  overdue: number;
  paidAmount: number;
  leftAmount: number;
};

function yearOf(monthYear: string): number {
  return Number(monthYear.slice(0, 4));
}

/** Years that have at least one quota, oldest first. */
export function quotaYears(quotas: OwnerQuota[]): number[] {
  return [...new Set(quotas.map((q) => yearOf(q.monthYear)))]
    .filter((year) => Number.isFinite(year))
    .sort((a, b) => a - b);
}

/** The year to show first: the current one if it has quotas, else the latest. */
export function defaultQuotaYear(
  quotas: OwnerQuota[],
  now = new Date(),
): number | null {
  const years = quotaYears(quotas);
  if (years.length === 0) return null;
  const current = now.getFullYear();
  return years.includes(current) ? current : years[years.length - 1];
}

export function quotaYearProgress(
  quotas: OwnerQuota[],
  year: number,
  now = new Date(),
): QuotaYearProgress {
  const currentMonth = monthYearFromDate(now);
  const byMonth = new Map<number, OwnerQuota[]>();
  for (const quota of quotas) {
    if (yearOf(quota.monthYear) !== year) continue;
    const month = Number(quota.monthYear.slice(5, 7));
    if (!(month >= 1 && month <= 12)) continue;
    byMonth.set(month, [...(byMonth.get(month) ?? []), quota]);
  }

  let paid = 0;
  let left = 0;
  let overdue = 0;
  let paidAmount = 0;
  let leftAmount = 0;

  const months: QuotaMonth[] = Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    const issued = byMonth.get(month) ?? [];
    if (issued.length === 0) return { month, state: "none", amount: 0 };

    const key = `${year}-${String(month).padStart(2, "0")}`;
    let amount = 0;
    let hasOverdue = false;
    let hasOpen = false;
    for (const quota of issued) {
      amount += quota.amount;
      const settled =
        quota.status === "paid"
          ? quota.amount
          : typeof quota.paidAmount === "number"
            ? quota.paidAmount
            : 0;
      paidAmount += settled;
      if (quota.status === "paid") {
        paid += 1;
      } else {
        left += 1;
        leftAmount += Math.max(0, quota.amount - settled);
        hasOpen = true;
        if (quota.status === "overdue") {
          overdue += 1;
          hasOverdue = true;
        }
      }
    }

    const state: QuotaMonthState = hasOverdue
      ? "overdue"
      : hasOpen
        ? key > currentMonth
          ? "upcoming"
          : "due"
        : "paid";
    return { month, state, amount };
  });

  return {
    year,
    months,
    total: paid + left,
    paid,
    left,
    overdue,
    paidAmount: Math.round(paidAmount * 100) / 100,
    leftAmount: Math.round(leftAmount * 100) / 100,
  };
}
