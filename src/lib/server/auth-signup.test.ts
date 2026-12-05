import { beforeEach, describe, expect, it } from "vitest";
import { UserRole } from "@/app/types";
import { EMPTY_PORTFOLIO } from "@/lib/portfolio/types";
import { registerAccount } from "./auth";
import {
  inviteMembership,
  isManagerAccount,
  resolveAccessMode,
} from "./memberships";
import { cloneEmptyStore, writeStore } from "./store";

function seedHostWithInvite(memberEmail: string) {
  const store = cloneEmptyStore();
  store.accounts["host@example.com"] = {
    id: "host",
    email: "host@example.com",
    name: "Host",
    password: "x",
    role: "Property Manager",
    roleCode: UserRole.PropertyManager,
    signupIntent: "professional",
  };
  store.portfolios["host@example.com"] = {
    ...EMPTY_PORTFOLIO,
    onboardingStep: "complete",
    organization: {
      name: "Host Org",
      legalName: "",
      taxId: "",
      email: "host@example.com",
      phone: "",
      website: "",
      addressLine1: "",
      city: "",
      postalCode: "",
      country: "PT",
    },
    condominiums: [
      {
        id: "c1",
        name: "Edifício Sol",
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
    units: [],
    owners: [
      {
        id: "o1",
        fullName: "Owner",
        taxId: "1",
        contacts: { phone: "", email: memberEmail, mailingAddress: null },
        monthlyQuota: 0,
        documents: [],
        entryDate: "2010-01-01",
        exitDate: null,
      },
    ],
  };
  writeStore(store);

  inviteMembership("host@example.com", {
    memberEmail,
    condominiumId: "c1",
    role: UserRole.Resident,
    ownerId: "o1",
    displayName: "Owner",
  });
}

describe("registerAccount signup intent", () => {
  beforeEach(() => {
    writeStore(cloneEmptyStore());
  });

  it("creates a professional manager account by default", () => {
    const user = registerAccount("Ana", "ana@example.com", "password123");
    expect(user.roleCode).toBe(UserRole.PropertyManager);
    expect(isManagerAccount("ana@example.com")).toBe(true);
    expect(resolveAccessMode("ana@example.com")).toBe("manager");
  });

  it("registers invited emails as portal accounts", () => {
    seedHostWithInvite("owner@example.com");
    const user = registerAccount(
      "Owner",
      "owner@example.com",
      "password123",
      "portal",
    );
    expect(user.roleCode).toBe(UserRole.Resident);
    expect(isManagerAccount("owner@example.com")).toBe(false);
    expect(resolveAccessMode("owner@example.com")).toBe("portal");
  });

  it("rejects portal intent without an invite", () => {
    expect(() =>
      registerAccount("X", "solo@example.com", "password123", "portal"),
    ).toThrow("inviteRequired");
  });

  it("lets an invited email choose a manager workspace explicitly", () => {
    seedHostWithInvite("both@example.com");
    const user = registerAccount(
      "Both",
      "both@example.com",
      "password123",
      "selfAdmin",
    );
    expect(user.roleCode).toBe(UserRole.PropertyManager);
    expect(isManagerAccount("both@example.com")).toBe(true);
  });
});
