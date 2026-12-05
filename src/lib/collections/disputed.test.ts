import { describe, expect, it } from "vitest";
import type { Owner, Unit } from "@/types";
import type { Portfolio } from "@/lib/portfolio/types";
import {
  isQuotaDisputed,
  normalizeQuotaPayment,
  withQuotaPaidAmount,
} from "./receipt";
import { quotasToOverdueItems, quotasToPaymentRows } from "./views";

const owners: Owner[] = [
  {
    id: "o1",
    fullName: "Ana Sofia Martins",
    taxId: "111",
    contacts: { phone: "", email: "a@x.com", mailingAddress: null },
    monthlyQuota: 100,
    documents: [],
    entryDate: "2020-01-01",
    exitDate: null,
  },
];

const units: Unit[] = [
  {
    id: "u1",
    condominiumId: "c1",
    label: "A-101",
    floor: "1",
    permillage: 50,
    type: "apartment",
    areaSqm: 80,
    occupancies: [{ ownerId: "o1", role: "owner" }],
  },
];

const portfolio = {
  organization: null,
  condominiums: [
    {
      id: "c1",
      name: "Condo Test",
      totalPermillage: 1000,
      commonAreas: [],
    },
  ],
  units,
  owners,
  onboardingStep: "complete",
} as unknown as Portfolio;

describe("disputed collection hold", () => {
  it("isQuotaDisputed reads the flag", () => {
    expect(
      isQuotaDisputed({
        id: "q1",
        ownerId: "o1",
        monthYear: "2026-01",
        amount: 100,
        status: "overdue",
        paymentDate: null,
        disputed: true,
      }),
    ).toBe(true);
    expect(
      isQuotaDisputed({
        id: "q1",
        ownerId: "o1",
        monthYear: "2026-01",
        amount: 100,
        status: "overdue",
        paymentDate: null,
      }),
    ).toBe(false);
  });

  it("maps disputed quotas to disputed payment rows", () => {
    const rows = quotasToPaymentRows(
      [
        {
          id: "q1",
          ownerId: "o1",
          monthYear: "2026-01",
          amount: 100,
          status: "overdue",
          paymentDate: null,
          paidAmount: 0,
          disputed: true,
        },
      ],
      portfolio,
      {},
    );
    expect(rows[0]?.status).toBe("disputed");
    expect(rows[0]?.quotaStatus).toBe("overdue");
    expect(rows[0]?.disputed).toBe(true);
    expect(rows[0]?.openAmount).toBe(100);
  });

  it("exposes remaining open amount for partials", () => {
    const rows = quotasToPaymentRows(
      [
        {
          id: "q1",
          ownerId: "o1",
          monthYear: "2026-01",
          amount: 100,
          status: "partial",
          paymentDate: "2026-01-10",
          paidAmount: 40,
        },
      ],
      portfolio,
      {},
    );
    expect(rows[0]?.amount).toBe(100);
    expect(rows[0]?.openAmount).toBe(60);
    expect(rows[0]?.paidAmount).toBe(40);
  });

  it("excludes disputed quotas from overdue items", () => {
    const items = quotasToOverdueItems(
      [
        {
          id: "q1",
          ownerId: "o1",
          monthYear: "2026-01",
          amount: 100,
          status: "overdue",
          paymentDate: null,
          paidAmount: 0,
          disputed: true,
        },
        {
          id: "q2",
          ownerId: "o1",
          monthYear: "2025-12",
          amount: 90,
          status: "overdue",
          paymentDate: null,
          paidAmount: 0,
        },
      ],
      portfolio,
      [],
    );
    expect(items.map((i) => i.id)).toEqual(["q2"]);
  });

  it("clears disputed when quota is fully paid", () => {
    const paid = withQuotaPaidAmount(
      {
        id: "q1",
        ownerId: "o1",
        monthYear: "2026-01",
        amount: 100,
        status: "overdue",
        paymentDate: null,
        paidAmount: 0,
        disputed: true,
      },
      100,
      "2026-02-01",
    );
    expect(paid.status).toBe("paid");
    expect(paid.disputed).toBe(false);

    const normalized = normalizeQuotaPayment({
      id: "q1",
      ownerId: "o1",
      monthYear: "2026-01",
      amount: 100,
      status: "paid",
      paymentDate: "2026-02-01",
      paidAmount: 100,
      disputed: true,
    });
    expect(normalized.disputed).toBe(false);
  });

  it("preserves disputed on unpaid normalize", () => {
    const normalized = normalizeQuotaPayment({
      id: "q1",
      ownerId: "o1",
      monthYear: "2026-01",
      amount: 100,
      status: "overdue",
      paymentDate: null,
      paidAmount: 0,
      disputed: true,
    });
    expect(normalized.disputed).toBe(true);
    expect(normalized.status).toBe("overdue");
  });
});
