import { describe, expect, it } from "vitest";
import { roundCurrency } from "@/lib/quota";
import {
  mockExtraordinaryCharges,
  mockExtraordinaryMoraCharges,
  mockExtraordinaryPaymentSpecs,
  mockExtraordinaryQuotas,
  mockQuotaPayments,
  mockServiceCharges,
  mockServiceCredits,
  mockServicePaymentSpecs,
} from "./domain";

describe("mockExtraordinaryCharges", () => {
  it("bills the roof waterproofing quota to the owners of Jardins da Amoreira", () => {
    const [quota] = mockExtraordinaryQuotas();
    const charges = mockExtraordinaryCharges();

    expect(quota?.id).toBe("xq-roof-1");
    expect(charges.map((charge) => charge.ownerId).sort()).toEqual([
      "1",
      "3",
      "6",
    ]);
    expect(charges.every((charge) => charge.kind === "extraordinary")).toBe(
      true,
    );
    expect(charges.every((charge) => charge.description === quota?.description)).toBe(
      true,
    );
    expect(
      roundCurrency(charges.reduce((sum, charge) => sum + charge.amount, 0)),
    ).toBe(quota?.totalAmount);
    expect(charges.find((charge) => charge.ownerId === "1")?.amount).toBeGreaterThan(
      0,
    );
  });

  it("records uneven partial payments and mora on the open balance", () => {
    const charge = mockExtraordinaryCharges().find(
      (item) => item.ownerId === "1",
    );
    const payments = mockExtraordinaryPaymentSpecs();
    const paid = roundCurrency(
      payments.reduce((sum, payment) => sum + payment.amount, 0),
    );
    const mora = mockExtraordinaryMoraCharges();

    expect(payments.every((payment) => payment.chargeId === charge?.id)).toBe(
      true,
    );
    expect(payments.map((payment) => payment.amount)).toEqual([2_000, 1_500]);
    expect(payments[0]?.date < "2026-07-31").toBe(true);
    expect(payments[1]?.date > "2026-07-31").toBe(true);
    expect(paid).toBeLessThan(charge?.amount ?? 0);
    expect(mora).toHaveLength(1);
    expect(mora[0]?.kind).toBe("mora");
    expect(mora[0]?.amount).toBeGreaterThan(0);
  });

  it("gives Ana paid, pending, overdue and a future quota in 2026", () => {
    const hers = mockQuotaPayments.filter(
      (quota) => quota.ownerId === "1" && quota.monthYear.startsWith("2026-"),
    );
    expect(hers.find((quota) => quota.monthYear === "2026-09")?.status).toBe(
      "paid",
    );
    expect(hers.find((quota) => quota.monthYear === "2026-08")?.status).toBe(
      "overdue",
    );
    expect(hers.find((quota) => quota.monthYear === "2026-10")?.status).toBe(
      "overdue",
    );
    expect(hers.find((quota) => quota.monthYear === "2026-11")?.status).toBe(
      "pending",
    );
    expect(hers.find((quota) => quota.monthYear === "2026-12")?.status).toBe(
      "pending",
    );
  });

  it("adds a paid service, an unpaid service and a credit on Ana's account", () => {
    const charges = mockServiceCharges();
    const payments = mockServicePaymentSpecs();
    const key = charges.find((charge) => charge.id === "chg-key-1");
    const hall = charges.find((charge) => charge.id === "chg-hall-1");

    expect(key?.kind).toBe("charge");
    expect(payments).toEqual([
      expect.objectContaining({
        chargeId: "chg-key-1",
        amount: key?.amount,
      }),
    ]);
    expect(payments.some((payment) => payment.chargeId === hall?.id)).toBe(
      false,
    );
    expect(mockServiceCredits()[0]?.kind).toBe("credit");
  });
});
