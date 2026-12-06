import { beforeEach, describe, expect, it } from "vitest";
import { EMPTY_PORTFOLIO } from "@/lib/portfolio/types";
import {
  acceptCondoHandoff,
  offerCondoHandoff,
} from "./condominium-handoff";
import { findTeamMembership } from "./org-team";
import { cloneEmptyStore, readStore, writeStore } from "./store";

function seedWorkspaces() {
  const store = cloneEmptyStore();
  store.accounts = {
    "a@example.com": {
      id: "a",
      email: "a@example.com",
      name: "Admin A",
      password: "x",
      role: "Property Manager",
    },
    "b@example.com": {
      id: "b",
      email: "b@example.com",
      name: "Admin B",
      password: "x",
      role: "Property Manager",
    },
  };
  store.portfolios["a@example.com"] = {
    ...EMPTY_PORTFOLIO,
    onboardingStep: "complete",
    organization: {
      name: "Gestora A",
      legalName: "",
      taxId: "",
      email: "a@example.com",
      phone: "",
      website: "",
      addressLine1: "",
      city: "",
      postalCode: "",
      country: "PT",
    },
    condominiums: [
      {
        id: "condo-1",
        name: "Torre Norte",
        address: {
          street: "Rua 1",
          postalCode: "1000-001",
          parish: "X",
          municipality: "Lisboa",
        },
        taxId: "500",
        deedDate: "2010-01-01",
        propertyRegistryNumber: "1",
        numberOfUnits: 1,
        totalPermillage: 1000,
        commonAreas: [],
        buildingType: "mid-rise",
        status: "active",
        constitutiveTitle: null,
        internalRegulations: {
          version: "1",
          date: "2010-01-01",
          file: null,
        },
      },
    ],
    units: [
      {
        id: "u1",
        condominiumId: "condo-1",
        label: "A-101",
        floor: "1",
        permillage: 1000,
        type: "apartment",
        areaSqm: 100,
        occupancies: [{ ownerId: "o1", role: "owner" }],
      },
    ],
    owners: [
      {
        id: "o1",
        fullName: "Owner One",
        taxId: "123",
        contacts: { phone: "", email: "o1@example.com", mailingAddress: null },
        monthlyQuota: 50,
        documents: [],
        entryDate: "2010-01-01",
        exitDate: null,
      },
    ],
  };
  store.finance["a@example.com"] = {
    budgets: [
      {
        id: "b1",
        condominiumId: "condo-1",
        year: 2025,
        valuesByCategory: { cleaning: 1000 },
        reserveFund: 100,
        status: "approved",
      },
    ],
    expenses: [],
    accounts: [],
    extraordinaryQuotas: [],
    closedExercises: [],
  };
  store.portfolios["b@example.com"] = {
    ...EMPTY_PORTFOLIO,
    onboardingStep: "complete",
    organization: {
      name: "Admin B",
      legalName: "",
      taxId: "",
      email: "b@example.com",
      phone: "",
      website: "",
      addressLine1: "",
      city: "",
      postalCode: "",
      country: "PT",
    },
    condominiums: [],
    units: [],
    owners: [],
  };
  writeStore(store);
}

describe("condominium handoff accept", () => {
  beforeEach(() => {
    seedWorkspaces();
  });

  it("migrates the condo slice and grants transition access to the source host", () => {
    const offer = offerCondoHandoff("a@example.com", {
      condominiumId: "condo-1",
      targetHostEmail: "b@example.com",
      transitionMonths: 3,
      confirmTransfer: true,
    });

    const result = acceptCondoHandoff("b@example.com", {
      handoffId: offer.id,
      confirmTransfer: true,
    });

    expect(result.offer.status).toBe("accepted");
    expect(result.moved.units).toBe(1);
    expect(result.moved.budgets).toBe(1);

    const store = readStore();
    expect(store.portfolios["a@example.com"].condominiums).toHaveLength(0);
    expect(store.portfolios["b@example.com"].condominiums.map((c) => c.id)).toEqual([
      "condo-1",
    ]);
    expect(store.finance["b@example.com"].budgets).toHaveLength(1);

    const membership = findTeamMembership("a@example.com");
    expect(membership?.hostEmail).toBe("b@example.com");
    expect(membership?.member.role).toBe("manager");
    expect(membership?.member.transitionUntil).toBeTruthy();
  });
});
