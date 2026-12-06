import { beforeEach, describe, expect, it } from "vitest";
import { emptyAssembly } from "@/lib/assemblies/storage";
import { EMPTY_ASSEMBLIES } from "@/lib/assemblies/types";
import { EMPTY_COMPLIANCE } from "@/lib/compliance/types";
import { EMPTY_FINANCE } from "@/lib/finance/types";
import { EMPTY_OPERATIONS } from "@/lib/operations/types";
import { EMPTY_PORTFOLIO } from "@/lib/portfolio/types";
import { formatWorksQuoteSourceId } from "@/lib/documents/works-quote-source";
import { EMPTY_WORKS } from "@/lib/works/types";
import { getAssemblies } from "./assemblies";
import {
  getCompliance,
  putCertificate,
  putPolicy,
} from "./compliance";
import {
  listManagerDocuments,
  syncAssemblyMinutesDocument,
  syncComplianceCertificateDocument,
  syncComplianceInsuranceDocument,
  syncFinanceExpenseDocument,
  syncOperationsContractDocument,
  syncWorksQuoteDocument,
  upsertDocument,
} from "./documents";
import { getFinance, putExpense } from "./finance";
import { getOperations, putContract } from "./operations";
import { getWorks } from "./works";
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
    policies: [
      {
        id: "pol-1",
        condominiumId: "condo-1",
        insurer: "Fidelidade",
        number: "AP-1",
        coverages: ["fire"],
        insuredCapital: 1_000_000,
        annualPremium: 100,
        renewalDate: "2027-01-01",
        file: null,
      },
    ],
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
  store.assemblies[EMAIL] = {
    ...EMPTY_ASSEMBLIES,
    assemblies: [
      emptyAssembly({
        id: "asm-1",
        condominiumId: "condo-1",
        type: "ordinary",
        title: "Assembleia ordinária 2026",
        status: "closed",
        scheduledDate: "2026-02-10",
        minutes: {
          text: "Acta provisória",
          file: null,
          recordedAt: "2026-02-10",
        },
      }),
    ],
  };
  store.works[EMAIL] = {
    ...EMPTY_WORKS,
    projects: [
      {
        id: "proj-1",
        number: "OB-2026-001",
        condominiumId: "condo-1",
        title: "Reparação de fachada",
        description: "",
        category: "facade",
        location: "",
        status: "quoting",
        quotes: [
          {
            id: "quote-1",
            vendorId: "vendor-1",
            amount: 1500,
            description: "Orçamento A",
            receivedAt: "2026-04-01",
            validUntil: "2026-05-01",
            document: null,
          },
        ],
        awardedQuoteId: null,
        assemblyId: null,
        agendaItemId: null,
        resolutionId: null,
        resolutionPassed: null,
        extraordinaryQuotaId: null,
        vendorId: null,
        notes: "",
        createdAt: "2026-04-01T00:00:00.000Z",
        updatedAt: "2026-04-01T00:00:00.000Z",
      },
    ],
  };
  writeStore(store);
}

describe("insurance policy document dual-write", () => {
  beforeEach(() => {
    seedWorkspace();
  });

  it("writes the insurance policy file when attaching from the archive", () => {
    upsertDocument(EMAIL, {
      condominiumId: "condo-1",
      kind: "insurance",
      title: "Fidelidade",
      subtitle: "AP-1",
      date: "2027-01-01",
      file: "data:application/pdf;base64,YQ==",
      source: "compliance",
      sourceId: "pol-1",
      visibility: "portal",
    });

    const policy = getCompliance(EMAIL).policies.find(
      (row) => row.id === "pol-1",
    );
    expect(policy?.file).toBe("data:application/pdf;base64,YQ==");

    const archived = listManagerDocuments(EMAIL).find(
      (doc) => doc.source === "compliance" && doc.sourceId === "pol-1",
    );
    expect(archived?.file).toBe("data:application/pdf;base64,YQ==");
  });

  it("syncs catalogue when a policy is saved with a file", () => {
    const policy = {
      id: "pol-1",
      condominiumId: "condo-1",
      insurer: "Fidelidade",
      number: "AP-1",
      coverages: ["fire"],
      insuredCapital: 1_000_000,
      annualPremium: 100,
      renewalDate: "2027-01-01",
      file: "data:application/pdf;base64,Yg==",
    };
    putPolicy(EMAIL, policy);
    syncComplianceInsuranceDocument(EMAIL, policy);

    const archived = listManagerDocuments(EMAIL).find(
      (doc) => doc.source === "compliance" && doc.sourceId === "pol-1",
    );
    expect(archived?.file).toBe("data:application/pdf;base64,Yg==");
  });
});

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

describe("assembly minutes document dual-write", () => {
  beforeEach(() => {
    seedWorkspace();
  });

  it("writes the minutes file on a closed assembly when attaching from the archive", () => {
    upsertDocument(EMAIL, {
      condominiumId: "condo-1",
      kind: "assembly-minutes",
      title: "Assembleia ordinária 2026",
      subtitle: "ordinary",
      date: "2026-02-10",
      file: "data:application/pdf;base64,YQ==",
      source: "assemblies",
      sourceId: "asm-1",
      visibility: "portal",
    });

    const assembly = getAssemblies(EMAIL).assemblies.find(
      (row) => row.id === "asm-1",
    );
    expect(assembly?.minutes.file).toBe("data:application/pdf;base64,YQ==");

    const archived = listManagerDocuments(EMAIL).find(
      (doc) => doc.source === "assemblies" && doc.sourceId === "asm-1",
    );
    expect(archived?.file).toBe("data:application/pdf;base64,YQ==");
    expect(archived?.textOnly).toBe(false);
  });

  it("syncs catalogue when minutes are recorded", () => {
    const assembly = getAssemblies(EMAIL).assemblies.find(
      (row) => row.id === "asm-1",
    )!;
    const withFile = {
      ...assembly,
      minutes: {
        ...assembly.minutes,
        file: "data:application/pdf;base64,Yg==",
      },
    };
    syncAssemblyMinutesDocument(EMAIL, withFile);

    const archived = listManagerDocuments(EMAIL).find(
      (doc) => doc.source === "assemblies" && doc.sourceId === "asm-1",
    );
    expect(archived?.file).toBe("data:application/pdf;base64,Yg==");
  });
});

describe("works quote document dual-write", () => {
  beforeEach(() => {
    seedWorkspace();
  });

  it("projects missing quote files and dual-writes on archive attach", () => {
    const sourceId = formatWorksQuoteSourceId("proj-1", "quote-1");
    const missing = listManagerDocuments(EMAIL).find(
      (doc) => doc.source === "works" && doc.sourceId === sourceId,
    );
    expect(missing?.file).toBeNull();

    upsertDocument(EMAIL, {
      condominiumId: "condo-1",
      kind: "works-quote",
      title: "Reparação de fachada",
      subtitle: "OB-2026-001",
      date: "2026-04-01",
      file: "data:application/pdf;base64,YQ==",
      source: "works",
      sourceId,
      visibility: "manager",
    });

    const quote = getWorks(EMAIL)
      .projects.find((row) => row.id === "proj-1")
      ?.quotes.find((row) => row.id === "quote-1");
    expect(quote?.document).toBe("data:application/pdf;base64,YQ==");

    const archived = listManagerDocuments(EMAIL).find(
      (doc) => doc.source === "works" && doc.sourceId === sourceId,
    );
    expect(archived?.file).toBe("data:application/pdf;base64,YQ==");
  });

  it("syncs catalogue when a quote document is saved", () => {
    const project = getWorks(EMAIL).projects.find((row) => row.id === "proj-1")!;
    const quote = {
      ...project.quotes[0],
      document: "data:application/pdf;base64,Yg==",
    };
    syncWorksQuoteDocument(EMAIL, project, quote);

    const archived = listManagerDocuments(EMAIL).find(
      (doc) =>
        doc.source === "works" &&
        doc.sourceId === formatWorksQuoteSourceId("proj-1", "quote-1"),
    );
    expect(archived?.file).toBe("data:application/pdf;base64,Yg==");
  });
});
