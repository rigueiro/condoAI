import type { QuotaPayment } from "@/types";
import type { AccountReceipt, OverdueItem } from "./types";
import { monthYearFromDate } from "./dates";

/** Share of the ordinary quota value due so far that has been paid, 0–100. */
export function collectionRate(
  quotas: QuotaPayment[],
  now = new Date(),
): number | null {
  const currentMonth = monthYearFromDate(now);
  let due = 0;
  let paid = 0;
  for (const quota of quotas) {
    if (quota.monthYear > currentMonth) continue;
    due += quota.amount;
    if (quota.status === "paid") paid += quota.amount;
    else if (typeof quota.paidAmount === "number") paid += quota.paidAmount;
  }
  if (due <= 0) return null;
  return (paid / due) * 100;
}

export type MonthlyCollection = {
  /** `YYYY-MM` */
  key: string;
  collected: number;
  target: number;
};

function shiftMonth(monthYear: string, delta: number): string {
  const [year, month] = monthYear.split("-").map(Number);
  return monthYearFromDate(new Date(year, month - 1 + delta, 1));
}

/**
 * Collected (receipts) vs expected (quotas issued) for the last `months`
 * months. The window ends at the latest month that has any activity, capped
 * at the current month, so a portfolio whose data stops in the past still
 * shows something meaningful instead of an empty chart.
 */
export function monthlyCollections(
  quotas: QuotaPayment[],
  receipts: AccountReceipt[],
  now = new Date(),
  months = 6,
): MonthlyCollection[] {
  const currentMonth = monthYearFromDate(now);
  const collected = new Map<string, number>();
  const target = new Map<string, number>();

  for (const quota of quotas) {
    target.set(quota.monthYear, (target.get(quota.monthYear) ?? 0) + quota.amount);
  }
  for (const receipt of receipts) {
    if (receipt.kind === "credit_note") continue;
    const key = receipt.date.slice(0, 7);
    collected.set(key, (collected.get(key) ?? 0) + receipt.amount);
  }

  const activity = [...target.keys(), ...collected.keys()]
    .filter((key) => key <= currentMonth)
    .sort();
  const end = activity.length > 0 ? activity[activity.length - 1] : currentMonth;

  return Array.from({ length: months }, (_, index) => {
    const key = shiftMonth(end, index - (months - 1));
    return {
      key,
      collected: Math.round((collected.get(key) ?? 0) * 100) / 100,
      target: Math.round((target.get(key) ?? 0) * 100) / 100,
    };
  });
}

export type DashboardActivity = {
  id: string;
  type: "payment" | "overdue";
  ownerName: string;
  place: string;
  amount: number;
  /** ISO date (`YYYY-MM-DD`) of the payment or the due date. */
  date: string;
};

/** Newest payments and overdue quotas, merged and sorted by date. */
export function recentActivity(
  receipts: AccountReceipt[],
  overdue: OverdueItem[],
  ownerLookup: (ownerId: string) => { name: string; place: string } | undefined,
  limit = 5,
): DashboardActivity[] {
  const payments: DashboardActivity[] = receipts
    .filter((receipt) => receipt.kind !== "credit_note")
    .map((receipt) => {
      const owner = ownerLookup(receipt.ownerId);
      return {
        id: `receipt-${receipt.id}`,
        type: "payment" as const,
        ownerName: owner?.name ?? "",
        place: owner?.place ?? "",
        amount: receipt.amount,
        date: receipt.date.slice(0, 10),
      };
    });
  const overdueRows: DashboardActivity[] = overdue.map((item) => ({
    id: `overdue-${item.id}`,
    type: "overdue",
    ownerName: item.ownerName,
    place: [item.unit, item.property].filter(Boolean).join(" · "),
    amount: item.amount,
    date: item.dueDate.slice(0, 10),
  }));

  return [...payments, ...overdueRows]
    .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id))
    .slice(0, limit);
}
