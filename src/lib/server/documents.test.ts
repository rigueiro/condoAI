import { beforeEach, describe, expect, it } from "vitest";
import { EMPTY_COMPLIANCE } from "@/lib/compliance/types";
import { EMPTY_PORTFOLIO } from "@/lib/portfolio/types";
import {
  getCompliance,
  putCertificate,
} from "./compliance";
import {
  listManagerDocuments,
  syncComplianceCertificateDocument,
  upsertDocument,
} from "./documents";
import { cloneEmptyStore, writeStore } from "./store";

const EMAIL = "docs@example.com";

function seedWorkspace() {
  const store = cloneEmptyStore();
  store.accounts = {
    [EMAIL]: {
      id: "a1",
      email: EMAIL,
      name: "Docs Admin",
      password: "x",
      role: "Property Manager",
    },
  };
  store.portfolios[EMAIL] = {
    ...EMPTY_PORTFOLIO,
    onboardingStep: "complete",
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
  };
  store.compliance[EMAIL] = {
    ...EMPTY_COMPLIANCE,
    certificates: [
      {
        id: "cert-1",
        condominiumId: "condo-1",
        type: "energy",
        validity: "2027-06-01",
        file: null,
      },
    ],
  };
  writeStore(store);
}

describe("certificate document dual-write", () => {
  beforeEach(() => {
    seedWorkspace();
  });

  it("writes the compliance certificate file when attaching from the archive", () => {
    upsertDocument(EMAIL, {
      condominiumId: "condo-1",
      kind: "certificate",
      title: "energy",
      date: "2027-06-01",
      file: "data:application/pdf;base64,YQ==",
      source: "compliance",
      sourceId: "cert-1",
      visibility: "portal",
    });

    const certificate = getCompliance(EMAIL).certificates.find(
      (row) => row.id === "cert-1",
    );
    expect(certificate?.file).toBe("data:application/pdf;base64,YQ==");

    const archived = listManagerDocuments(EMAIL).find(
      (doc) => doc.source === "compliance" && doc.sourceId === "cert-1",
    );
    expect(archived?.file).toBe("data:application/pdf;base64,YQ==");
  });

  it("syncs catalogue when a certificate is saved with a file", () => {
    putCertificate(EMAIL, {
      id: "cert-1",
      condominiumId: "condo-1",
      type: "energy",
      validity: "2027-06-01",
      file: "data:application/pdf;base64,Yg==",
    });
    syncComplianceCertificateDocument(EMAIL, {
      id: "cert-1",
      condominiumId: "condo-1",
      type: "energy",
      validity: "2027-06-01",
      file: "data:application/pdf;base64,Yg==",
    });

    const archived = listManagerDocuments(EMAIL).find(
      (doc) => doc.source === "compliance" && doc.sourceId === "cert-1",
    );
    expect(archived?.file).toBe("data:application/pdf;base64,Yg==");
  });
});
