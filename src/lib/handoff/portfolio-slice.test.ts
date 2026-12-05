import { describe, expect, it } from "vitest";
import type { Portfolio } from "@/lib/portfolio/types";
import {
  mergePortfolioSlice,
  slicePortfolioForHandoff,
} from "./portfolio-slice";

function portfolio(): Portfolio {
  return {
    organization: null,
    onboardingStep: "complete",
    condominiums: [
      {
        id: "c1",
        name: "Edifício A",
        address: {
          street: "Rua 1",
          postalCode: "1000-001",
          parish: "X",
          municipality: "Lisboa",
        },
        taxId: "500000000",
        deedDate: "2000-01-01",
        propertyRegistryNumber: "1",
        numberOfUnits: 2,
        totalPermillage: 1000,
        commonAreas: [],
        buildingType: "mid-rise",
        status: "active",
        constitutiveTitle: null,
        internalRegulations: { version: "1", date: "2020-01-01", file: null },
      },
      {
        id: "c2",
        name: "Edifício B",
        address: {
          street: "Rua 2",
          postalCode: "1000-002",
          parish: "X",
          municipality: "Lisboa",
        },
        taxId: "500000001",
        deedDate: "2001-01-01",
        propertyRegistryNumber: "2",
        numberOfUnits: 1,
        totalPermillage: 1000,
        commonAreas: [],
        buildingType: "mid-rise",
        status: "active",
        constitutiveTitle: null,
        internalRegulations: { version: "1", date: "2020-01-01", file: null },
      },
    ],
    units: [
      {
        id: "u1",
        condominiumId: "c1",
        label: "A-101",
        floor: "1",
        permillage: 500,
        type: "apartment",
        areaSqm: 80,
        occupancies: [{ ownerId: "o-shared", role: "owner" }],
      },
      {
        id: "u2",
        condominiumId: "c1",
        label: "A-102",
        floor: "1",
        permillage: 500,
        type: "apartment",
        areaSqm: 80,
        occupancies: [{ ownerId: "o-only", role: "owner" }],
      },
      {
        id: "u3",
        condominiumId: "c2",
        label: "B-101",
        floor: "1",
        permillage: 1000,
        type: "apartment",
        areaSqm: 90,
        occupancies: [{ ownerId: "o-shared", role: "owner" }],
      },
    ],
    owners: [
      {
        id: "o-shared",
        fullName: "Shared Owner",
        taxId: "100",
        contacts: {
          phone: "",
          email: "shared@example.com",
          mailingAddress: null,
        },
        monthlyQuota: 0,
        documents: [],
        entryDate: "2020-01-01",
        exitDate: null,
      },
      {
        id: "o-only",
        fullName: "Only Owner",
        taxId: "200",
        contacts: {
          phone: "",
          email: "only@example.com",
          mailingAddress: null,
        },
        monthlyQuota: 0,
        documents: [],
        entryDate: "2020-01-01",
        exitDate: null,
      },
    ],
  };
}

describe("slicePortfolioForHandoff", () => {
  it("moves exclusive owners and clones shared ones", () => {
    let seq = 0;
    const result = slicePortfolioForHandoff(portfolio(), "c1", () => {
      seq += 1;
      return `clone-${seq}`;
    });

    expect(result.units).toHaveLength(2);
    expect(result.remap.movedOwnerIds).toEqual(["o-only"]);
    expect(result.remap.clonedByOldId["o-shared"]).toBe("clone-1");
    expect(
      result.units
        .find((unit) => unit.id === "u1")
        ?.occupancies.map((row) => row.ownerId),
    ).toEqual(["clone-1"]);
    expect(result.sourceAfter.condominiums.map((c) => c.id)).toEqual(["c2"]);
    expect(result.sourceAfter.owners.map((o) => o.id)).toEqual(["o-shared"]);
  });

  it("merges into an empty target portfolio", () => {
    const sliced = slicePortfolioForHandoff(portfolio(), "c1", () => "clone-1");
    const merged = mergePortfolioSlice(
      {
        organization: null,
        condominiums: [],
        units: [],
        owners: [],
        onboardingStep: 1,
      },
      sliced,
    );
    expect(merged.condominiums).toHaveLength(1);
    expect(merged.units).toHaveLength(2);
    expect(merged.owners).toHaveLength(2);
  });
});
