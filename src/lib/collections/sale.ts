import { roundCurrency } from "@/lib/quota";
import type { AllocationInput, CollectionsState } from "./types";
import {
  accountBalance,
  addChargeToState,
  issueReceipt,
  quotaDueDate,
} from "./ledger";
import { isQuotaOpen, quotaRemaining } from "./receipt";

const SETTLEMENT_NOTES = "Sale settlement";

/** Pay seller open quotas due on or before the sale date in one multi-line receipt; credit leftover. */
export function settleOwnerAsOf(
  state: CollectionsState,
  ownerId: string,
  condominiumId: string,
  saleDate: string,
): { state: CollectionsState; paidAmount: number; receipts: number } {
  const open = state.quotas.filter(
    (quota) =>
      quota.ownerId === ownerId &&
      isQuotaOpen(quota) &&
      quotaDueDate(quota.monthYear) <= saleDate,
  );

  let next = state;
  let paidAmount = 0;
  let receipts = 0;

  if (open.length > 0) {
    const allocations: AllocationInput[] = open.map((quota) => ({
      target: "quota" as const,
      quotaId: quota.id,
      amount: quotaRemaining(quota),
      label: quota.monthYear,
    }));
    const amount = roundCurrency(
      allocations.reduce((sum, line) => sum + Number(line.amount), 0),
    );
    const issued = issueReceipt(next, {
      ownerId,
      condominiumId,
      date: saleDate,
      amount,
      paymentMethod: "Bank Transfer",
      notes: SETTLEMENT_NOTES,
      allocations,
    });
    next = issued.state;
    paidAmount += amount;
    receipts += 1;
  }

  const leftover = accountBalance(
    ownerId,
    next.quotas,
    next.charges,
    next.receipts,
    saleDate,
  );
  if (leftover > 0) {
    next = addChargeToState(next, {
      id: crypto.randomUUID(),
      ownerId,
      condominiumId,
      date: saleDate,
      kind: "credit",
      description: SETTLEMENT_NOTES,
      amount: leftover,
    });
    paidAmount += leftover;
  }

  return { state: next, paidAmount: roundCurrency(paidAmount), receipts };
}

/** Move unpaid quotas due after the sale to the buyer (full-exit only). */
export function reassignOpenQuotasAfter(
  state: CollectionsState,
  fromOwnerId: string,
  toOwnerId: string,
  saleDate: string,
): CollectionsState {
  return {
    ...state,
    quotas: state.quotas.map((quota) => {
      if (quota.ownerId !== fromOwnerId) return quota;
      if (!isQuotaOpen(quota)) return quota;
      if (quotaDueDate(quota.monthYear) <= saleDate) return quota;
      return { ...quota, ownerId: toOwnerId };
    }),
  };
}
