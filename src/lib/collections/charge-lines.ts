import type { ChargeKind, LedgerMovement } from "./types";
import { roundCurrency } from "@/lib/quota";

export type ChargeLine = {
  id: string;
  date: string;
  kind: ChargeKind;
  description: string;
  amount: number;
  paid: number;
};

/** Groups extra charges (not monthly quotas) with the receipts that settle them. */
export function chargeLinesFromMovements(
  movements: LedgerMovement[],
): ChargeLine[] {
  const paid = new Map<string, number>();
  for (const movement of movements) {
    if (movement.source !== "receipt" || !movement.chargeId) continue;
    const sign =
      movement.receiptKind === "credit_note" || movement.side === "debit"
        ? -1
        : 1;
    paid.set(
      movement.chargeId,
      roundCurrency(
        (paid.get(movement.chargeId) ?? 0) + sign * movement.amount,
      ),
    );
  }

  return movements
    .filter((movement) => movement.source === "charge" && movement.chargeId)
    .map((movement) => ({
      id: movement.chargeId as string,
      date: movement.date,
      kind: movement.chargeKind ?? "charge",
      description: movement.description,
      amount: movement.amount,
      paid:
        movement.chargeKind === "credit"
          ? movement.amount
          : (paid.get(movement.chargeId as string) ?? 0),
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}
