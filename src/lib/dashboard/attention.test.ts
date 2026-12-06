import { describe, expect, it } from "vitest";
import {
  buildCondoPulses,
  buildDashboardAttention,
  countByCategory,
} from "./attention";
import type { Assembly } from "@/lib/assemblies/types";
import type { Condominium } from "@/types";

function condo(
  overrides: Partial<Condominium> & Pick<Condominium, "id" | "name">,
): Condominium {
  return {
    numberOfUnits: 10,
    totalPermillage: 1000,
    address: {
      street: "Rua",
      postalCode: "1000-001",
      parish: "Misericórdia",
      municipality: "Lisboa",
    },
    taxId: "500000000",
    deedDate: "2020-01-01",
    propertyRegistryNumber: "1",
    commonAreas: [],
    buildingType: "mid-rise",
    status: "active",
    constitutiveTitle: null,
    internalRegulations: { version: "1", date: "2020-01-01", file: null },
    ...overrides,
  };
}

function assembly(
  overrides: Partial<Assembly> & Pick<Assembly, "id" | "status" | "title">,
): Assembly {
  return {
    condominiumId: "c1",
    type: "ordinary",
    scheduledDate: "2026-04-01",
    scheduledTime: "18:00",
    location: "Sala",
    call: 1,
    agenda: [],
    summons: null,
    attendance: [],
    votes: [],
    minutes: { text: "", file: null, recordedAt: null },
    resolutions: [],
    ...overrides,
  };
}

describe("buildDashboardAttention", () => {
  it("ranks overdue collections and open assemblies ahead of drafts", () => {
    const condominiums = [
      condo({ id: "c1", name: "Alfa" }),
      condo({ id: "c2", name: "Beta" }),
    ];
    const items = buildDashboardAttention({
      condominiums,
      overdueItems: [
        {
          id: "q1",
          ownerName: "Ana",
          unit: "A",
          property: "Alfa",
          propertyId: "c1",
          amount: 100,
          dueDate: "2026-01-01",
        },
        {
          id: "q2",
          ownerName: "Bruno",
          unit: "B",
          property: "Alfa",
          propertyId: "c1",
          amount: 50,
          dueDate: "2026-01-01",
        },
      ],
      draftBudgets: [
        {
          id: "b1",
          condominiumId: "c2",
          condominiumName: "Beta",
          year: 2026,
          total: 1000,
          categoryCount: 3,
          reserveShortfall: 0,
        },
      ],
      assemblies: [
        assembly({
          id: "a1",
          status: "in_session",
          title: "Assembleia em curso",
          condominiumId: "c2",
        }),
        assembly({
          id: "a2",
          status: "closed",
          title: "Fechada",
          condominiumId: "c1",
        }),
      ],
      mandates: [],
      compliance: [],
      contracts: [],
      works: [],
      occurrences: [],
      requests: [],
    });

    expect(items.map((row) => row.category)).toEqual([
      "collections",
      "assemblies",
      "finance",
    ]);
    expect(items[0]?.condominiumId).toBe("c1");
    expect(countByCategory(items).collections).toBe(1);
  });
});

describe("buildCondoPulses", () => {
  it("sorts condominiums with the most attention first", () => {
    const condominiums = [
      condo({ id: "c1", name: "Alfa", numberOfUnits: 20 }),
      condo({ id: "c2", name: "Beta", numberOfUnits: 8 }),
    ];
    const attention = buildDashboardAttention({
      condominiums,
      overdueItems: [
        {
          id: "q1",
          ownerName: "Ana",
          unit: "A",
          property: "Beta",
          propertyId: "c2",
          amount: 80,
          dueDate: "2026-01-01",
        },
      ],
      draftBudgets: [],
      assemblies: [],
      mandates: [
        {
          id: "m1",
          condominiumId: "c2",
          condominiumName: "Beta",
          kind: "missing",
          mandateId: null,
          endsOn: null,
          presidenteName: null,
        },
      ],
      compliance: [],
      contracts: [],
      works: [],
      occurrences: [],
      requests: [],
    });

    const pulses = buildCondoPulses(condominiums, attention, [
      {
        id: "q1",
        ownerName: "Ana",
        unit: "A",
        property: "Beta",
        propertyId: "c2",
        amount: 80,
        dueDate: "2026-01-01",
      },
    ]);

    expect(pulses[0]?.condominiumId).toBe("c2");
    expect(pulses[0]?.attentionCount).toBeGreaterThan(0);
    expect(pulses[1]?.attentionCount).toBe(0);
  });
});
