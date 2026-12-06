import { beforeEach, describe, expect, it } from "vitest";
import { EMPTY_COMPLIANCE } from "@/lib/compliance/types";
import { EMPTY_FINANCE } from "@/lib/finance/types";
import { EMPTY_OPERATIONS } from "@/lib/operations/types";
import { EMPTY_PORTFOLIO } from "@/lib/portfolio/types";
import {
  getCompliance,
  putCertificate,
} from "./compliance";
import {
  listManagerDocuments,
  syncComplianceCertificateDocument,
  syncFinanceExpenseDocument,
  syncOperationsContractDocument,
  upsertDocument,
} from "./documents";
import { getFinance, putExpense } from "./finance";
import { getOperations, putContract } from "./operations";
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
  store.operations[EMAIL] = {
    ...EMPTY_OPERATIONS,
    contracts: [
      {
        id: "contract-1",
        condominiumId: "condo-1",
        vendorId: "vendor-1",
        service: "Elevadores",
        monthlyValue: 120,
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        document: null,
      },
    ],
  };
  store.finance[EMAIL] = {
    ...EMPTY_FINANCE,
    expenses: [
      {
        id: "exp-1",
        condominiumId: "condo-1",
        date: "2026-03-15",
        amount: 250,
        category: "maintenance",
        vendorId: null,
        supplier: "ElevaLda",
        invoice: null,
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

describe("maintenance contract document dual-write", () => {
  beforeEach(() => {
    seedWorkspace();
  });

  it("writes the operations contract document when attaching from the archive", () => {
    upsertDocument(EMAIL, {
      condominiumId: "condo-1",
      kind: "maintenance-contract",
      title: "Elevadores",
      date: "2026-01-01",
      file: "data:application/pdf;base64,YQ==",
      source: "operations",
      sourceId: "contract-1",
      visibility: "manager",
    });

    const contract = getOperations(EMAIL).contracts.find(
      (row) => row.id === "contract-1",
    );
    expect(contract?.document).toBe("data:application/pdf;base64,YQ==");

    const archived = listManagerDocuments(EMAIL).find(
      (doc) => doc.source === "operations" && doc.sourceId === "contract-1",
    );
    expect(archived?.file).toBe("data:application/pdf;base64,YQ==");
  });

  it("syncs catalogue when a contract is saved with a document", () => {
    const contract = {
      id: "contract-1",
      condominiumId: "condo-1",
      vendorId: "vendor-1",
      service: "Elevadores",
      monthlyValue: 120,
      startDate: "2026-01-01",
      endDate: "2026-12-31",
      document: "data:application/pdf;base64,Yg==",
    };
    putContract(EMAIL, contract);
    syncOperationsContractDocument(EMAIL, contract);

    const archived = listManagerDocuments(EMAIL).find(
      (doc) => doc.source === "operations" && doc.sourceId === "contract-1",
    );
    expect(archived?.file).toBe("data:application/pdf;base64,Yg==");
  });
});

describe("invoice document dual-write", () => {
  beforeEach(() => {
    seedWorkspace();
  });

  it("writes the finance expense invoice when attaching from the archive", () => {
    upsertDocument(EMAIL, {
      condominiumId: "condo-1",
      kind: "invoice",
      title: "ElevaLda",
      subtitle: "maintenance",
      date: "2026-03-15",
      file: "data:application/pdf;base64,YQ==",
      source: "finance",
      sourceId: "exp-1",
      visibility: "manager",
    });

    const expense = getFinance(EMAIL).expenses.find((row) => row.id === "exp-1");
    expect(expense?.invoice).toBe("data:application/pdf;base64,YQ==");

    const archived = listManagerDocuments(EMAIL).find(
      (doc) => doc.source === "finance" && doc.sourceId === "exp-1",
    );
    expect(archived?.file).toBe("data:application/pdf;base64,YQ==");
  });

  it("syncs catalogue when an expense is saved with an invoice", () => {
    const expense = {
      id: "exp-1",
      condominiumId: "condo-1",
      date: "2026-03-15",
      amount: 250,
      category: "maintenance",
      vendorId: null,
      supplier: "ElevaLda",
      invoice: "data:application/pdf;base64,Yg==",
    };
    putExpense(EMAIL, expense);
    syncFinanceExpenseDocument(EMAIL, expense);

    const archived = listManagerDocuments(EMAIL).find(
      (doc) => doc.source === "finance" && doc.sourceId === "exp-1",
    );
    expect(archived?.file).toBe("data:application/pdf;base64,Yg==");
  });
});
