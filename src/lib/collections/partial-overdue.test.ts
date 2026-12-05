import { describe, expect, it } from "vitest";
import type { Owner, Unit } from "@/types";
import type { Portfolio } from "@/lib/portfolio/types";
import {
  isQuotaCollectibleOverdue,
  quotasToOverdueItems,
} from "./views";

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

describe("past-due partials in overdue chase", () => {
  it("treats past-due partials as collectible overdue", () => {
    expect(
      isQuotaCollectibleOverdue(
        {
          id: "q1",
          ownerId: "o1",
          monthYear: "2026-01",
          amount: 100,
          status: "partial",
          paymentDate: "2026-01-10",
          paidAmount: 40,
        },
        "2026-02-01",
      ),
    ).toBe(true);

    expect(
      isQuotaCollectibleOverdue(
        {
          id: "q2",
          ownerId: "o1",
          monthYear: "2026-03",
          amount: 100,
          status: "partial",
          paymentDate: "2026-03-02",
          paidAmount: 40,
        },
        "2026-03-05",
      ),
    ).toBe(false);
  });

  it("lists past-due partials with remaining amount", () => {
    const items = quotasToOverdueItems(
      [
        {
          id: "q-partial",
          ownerId: "o1",
          monthYear: "2026-01",
          amount: 100,
          status: "partial",
          paymentDate: "2026-01-10",
          paidAmount: 35,
        },
        {
          id: "q-overdue",
          ownerId: "o1",
          monthYear: "2025-12",
          amount: 90,
          status: "overdue",
          paymentDate: null,
          paidAmount: 0,
        },
        {
          id: "q-future-partial",
          ownerId: "o1",
          monthYear: "2099-01",
          amount: 80,
          status: "partial",
          paymentDate: "2099-01-02",
          paidAmount: 10,
        },
      ],
      portfolio,
      [],
      "2026-02-15",
    );

    expect(items.map((i) => i.id).sort()).toEqual([
      "q-overdue",
      "q-partial",
    ]);
    expect(items.find((i) => i.id === "q-partial")?.amount).toBe(65);
    expect(items.find((i) => i.id === "q-overdue")?.amount).toBe(90);
  });

  it("keeps disputed past-due partials out of overdue", () => {
    const items = quotasToOverdueItems(
      [
        {
          id: "q1",
          ownerId: "o1",
          monthYear: "2026-01",
          amount: 100,
          status: "partial",
          paymentDate: "2026-01-10",
          paidAmount: 20,
          disputed: true,
        },
      ],
      portfolio,
      [],
      "2026-02-15",
    );
    expect(items).toHaveLength(0);
  });
});
