import { describe, expect, it } from "vitest";
import type { AccountCharge, AccountReceipt } from "./types";
import { buildExtract } from "./ledger";
import { chargeLinesFromMovements } from "./charge-lines";
import { roundCurrency } from "@/lib/quota";

function receipt(
  partial: Pick<AccountReceipt, "id" | "date" | "amount" | "chargeId" | "sequence" | "number">,
): AccountReceipt {
  const chargeId = partial.chargeId ?? null;
  return {
    ownerId: "1",
    condominiumId: "1",
    kind: "receipt",
    status: "issued",
    paymentMethod: "Bank Transfer",
    notes: null,
    year: 2026,
    quotaId: null,
    allocations: chargeId
      ? [
          {
            id: `alloc-${partial.id}`,
            target: "charge",
            chargeId,
            amount: partial.amount,
          },
        ]
      : [
          {
            id: `alloc-${partial.id}`,
            target: "unapplied",
            amount: partial.amount,
          },
        ],
    ...partial,
  };
}

function charge(
  partial: Pick<AccountCharge, "id" | "date" | "kind" | "description" | "amount">,
): AccountCharge {
  return {
    ownerId: "1",
    condominiumId: "1",
    ...partial,
  };
}

describe("chargeLinesFromMovements", () => {
  it("shows what was paid against an extraordinary quota, a service and a credit", () => {
    const movements = buildExtract(
      "1",
      [],
      [
        charge({
          id: "chg-xq",
          date: "2026-06-15",
          kind: "extraordinary",
          description: "Impermeabilização da cobertura",
          amount: 8067.47,
        }),
        charge({
          id: "chg-key",
          date: "2026-03-02",
          kind: "charge",
          description: "Cópia de chave da porta principal",
          amount: 25,
        }),
        charge({
          id: "chg-hall",
          date: "2026-09-14",
          kind: "charge",
          description: "Reserva do salão de condomínio",
          amount: 40,
        }),
        charge({
          id: "chg-deposit",
          date: "2026-04-02",
          kind: "credit",
          description: "Devolução da caução do salão",
          amount: 20,
        }),
      ],
      [
        receipt({
          id: "rcpt-1",
          date: "2026-07-20",
          amount: 2000,
          chargeId: "chg-xq",
          sequence: 1,
          number: "RCP-2026-0001",
        }),
        receipt({
          id: "rcpt-2",
          date: "2026-10-15",
          amount: 1500,
          chargeId: "chg-xq",
          sequence: 2,
          number: "RCP-2026-0002",
        }),
        receipt({
          id: "rcpt-key",
          date: "2026-03-05",
          amount: 25,
          chargeId: "chg-key",
          sequence: 3,
          number: "RCP-2026-0003",
        }),
      ],
    );

    const lines = chargeLinesFromMovements(movements);
    const byId = Object.fromEntries(lines.map((line) => [line.id, line]));

    expect(movements.find((row) => row.receiptId === "rcpt-1")?.chargeId).toBe(
      "chg-xq",
    );
    expect(byId["chg-xq"]?.paid).toBe(3500);
    expect(roundCurrency((byId["chg-xq"]?.amount ?? 0) - 3500)).toBe(4567.47);
    expect(byId["chg-key"]?.paid).toBe(byId["chg-key"]?.amount);
    expect(byId["chg-hall"]?.paid).toBe(0);
    expect(byId["chg-deposit"]?.kind).toBe("credit");
    expect(byId["chg-deposit"]?.paid).toBe(20);
  });
});
