import {
  buildDocumentArchive,
  type DocumentArchiveInput,
} from "@/lib/documents/archive";
import {
  mergeDocumentArchive,
  normalizeDocumentsState,
  removeStoredDocument,
  upsertStoredDocument,
} from "@/lib/documents/storage";
import {
  EMPTY_DOCUMENTS,
  type DocumentsState,
  type ManagerDocument,
  type StoredDocument,
  type UpsertStoredDocumentInput,
} from "@/lib/documents/types";
import type { PortalDocument, PortalDocumentKind } from "@/lib/memberships/types";
import type { Assembly } from "@/lib/assemblies/types";
import type { WorksProject, WorksQuote } from "@/lib/works/types";
import type {
  Certificate,
  Expense,
  InsurancePolicy,
  MaintenanceContract,
} from "@/types";
import {
  formatWorksQuoteSourceId,
  parseWorksQuoteSourceId,
} from "@/lib/documents/works-quote-source";
import { getAssemblies, patchAssemblyMinutesFile } from "./assemblies";
import { getCompliance, putCertificate, putPolicy } from "./compliance";
import { getFinance, putExpense } from "./finance";
import { getOperations, putContract } from "./operations";
import { getPortfolio } from "./portfolio";
import { readStore, writeStore } from "./store";
import { getWorks, patchWorksQuoteDocument } from "./works";

const PORTAL_KINDS = new Set<PortalDocumentKind>([
  "constitutive-title",
  "internal-regulations",
  "insurance",
  "certificate",
  "assembly-minutes",
  "general",
]);

function loadDocuments(email: string): { key: string; state: DocumentsState } {
  const key = email.trim().toLowerCase();
  const existing = readStore().documents[key];
  if (existing) {
    return { key, state: normalizeDocumentsState(existing) };
  }
  return { key, state: { ...EMPTY_DOCUMENTS } };
}

export function getDocumentsState(email: string): DocumentsState {
  return loadDocuments(email).state;
}

function mutateDocuments(
  email: string,
  mutator: (current: DocumentsState) => DocumentsState,
): DocumentsState {
  const { key, state } = loadDocuments(email);
  const next = normalizeDocumentsState(mutator(state));
  const store = readStore();
  store.documents[key] = next;
  writeStore(store);
  return next;
}

function archiveInputForHost(email: string): DocumentArchiveInput {
  const portfolio = getPortfolio(email);
  const compliance = getCompliance(email);
  const assemblies = getAssemblies(email);
  const finance = getFinance(email);
  const operations = getOperations(email);
  const works = getWorks(email);
  return {
    condominiums: portfolio.condominiums,
    policies: compliance.policies,
    certificates: compliance.certificates,
    assemblies: assemblies.assemblies,
    expenses: finance.expenses,
    contracts: operations.contracts,
    worksProjects: works.projects,
  };
}

/** Manager archive: domain projections + first-class stored documents. */
export function listManagerDocuments(
  email: string,
  condominiumId?: string | null,
): ManagerDocument[] {
  const projected = buildDocumentArchive({
    ...archiveInputForHost(email),
    condominiumId: condominiumId ?? null,
  });
  const stored = getDocumentsState(email).documents.filter((doc) =>
    !condominiumId || doc.condominiumId === condominiumId,
  );
  return mergeDocumentArchive(projected, stored);
}

export function upsertDocument(
  email: string,
  input: UpsertStoredDocumentInput,
): DocumentsState {
  if (!input.condominiumId.trim() || !input.title.trim()) {
    throw new Error("badRequest");
  }
  const portfolio = getPortfolio(email);
  if (!portfolio.condominiums.some((condo) => condo.id === input.condominiumId)) {
    throw new Error("condominiumNotFound");
  }
  if (
    input.source === "compliance" &&
    input.kind === "certificate" &&
    input.sourceId &&
    input.file
  ) {
    const certificate = getCompliance(email).certificates.find(
      (row) => row.id === input.sourceId,
    );
    if (!certificate) throw new Error("notFound");
    putCertificate(email, { ...certificate, file: input.file });
  }
  if (
    input.source === "compliance" &&
    input.kind === "insurance" &&
    input.sourceId &&
    input.file
  ) {
    const policy = getCompliance(email).policies.find(
      (row) => row.id === input.sourceId,
    );
    if (!policy) throw new Error("notFound");
    putPolicy(email, { ...policy, file: input.file });
  }
  if (
    input.source === "operations" &&
    input.kind === "maintenance-contract" &&
    input.sourceId &&
    input.file
  ) {
    const contract = getOperations(email).contracts.find(
      (row) => row.id === input.sourceId,
    );
    if (!contract) throw new Error("notFound");
    putContract(email, { ...contract, document: input.file });
  }
  if (
    input.source === "finance" &&
    input.kind === "invoice" &&
    input.sourceId &&
    input.file
  ) {
    const expense = getFinance(email).expenses.find(
      (row) => row.id === input.sourceId,
    );
    if (!expense) throw new Error("notFound");
    putExpense(email, { ...expense, invoice: input.file });
  }
  if (
    input.source === "assemblies" &&
    input.kind === "assembly-minutes" &&
    input.sourceId &&
    input.file
  ) {
    const assembly = getAssemblies(email).assemblies.find(
      (row) => row.id === input.sourceId,
    );
    if (!assembly) throw new Error("notFound");
    patchAssemblyMinutesFile(email, assembly.id, input.file);
  }
  if (
    input.source === "works" &&
    input.kind === "works-quote" &&
    input.sourceId &&
    input.file
  ) {
    const parsed = parseWorksQuoteSourceId(input.sourceId);
    if (!parsed) throw new Error("badRequest");
    const project = getWorks(email).projects.find(
      (row) => row.id === parsed.projectId,
    );
    if (!project?.quotes.some((row) => row.id === parsed.quoteId)) {
      throw new Error("notFound");
    }
    patchWorksQuoteDocument(
      email,
      parsed.projectId,
      parsed.quoteId,
      input.file,
    );
  }
  return mutateDocuments(email, (current) =>
    upsertStoredDocument(current, {
      ...input,
      textOnly: input.file ? false : input.textOnly,
    }),
  );
}

export function deleteDocument(email: string, id: string): DocumentsState {
  const existing = getDocumentsState(email).documents.find((row) => row.id === id);
  if (!existing) throw new Error("notFound");
  if (existing.source !== "documents") {
    throw new Error("documentLinked");
  }
  return mutateDocuments(email, (current) => removeStoredDocument(current, id));
}

/**
 * Dual-write a compliance certificate into the documents catalogue when the
 * certificate record changes.
 */
export function syncComplianceCertificateDocument(
  email: string,
  certificate: Certificate,
): void {
  mutateDocuments(email, (current) =>
    upsertStoredDocument(current, {
      condominiumId: certificate.condominiumId,
      kind: "certificate",
      title: certificate.type,
      date: String(certificate.validity).slice(0, 10),
      file: certificate.file,
      source: "compliance",
      sourceId: certificate.id,
      visibility: "portal",
    }),
  );
}

/**
 * Dual-write an insurance policy PDF into the documents catalogue when the
 * policy record changes.
 */
export function syncComplianceInsuranceDocument(
  email: string,
  policy: InsurancePolicy,
): void {
  mutateDocuments(email, (current) =>
    upsertStoredDocument(current, {
      condominiumId: policy.condominiumId,
      kind: "insurance",
      title: policy.insurer,
      subtitle: policy.number,
      date: String(policy.renewalDate).slice(0, 10),
      file: policy.file,
      source: "compliance",
      sourceId: policy.id,
      visibility: "portal",
    }),
  );
}

/**
 * Dual-write a maintenance contract PDF into the documents catalogue when the
 * operations record changes.
 */
export function syncOperationsContractDocument(
  email: string,
  contract: MaintenanceContract,
): void {
  mutateDocuments(email, (current) =>
    upsertStoredDocument(current, {
      condominiumId: contract.condominiumId,
      kind: "maintenance-contract",
      title: contract.service,
      date: String(contract.startDate).slice(0, 10),
      file: contract.document,
      source: "operations",
      sourceId: contract.id,
      visibility: "manager",
    }),
  );
}

/**
 * Dual-write a supplier invoice into the documents catalogue when the
 * finance expense record changes.
 */
export function syncFinanceExpenseDocument(
  email: string,
  expense: Expense,
): void {
  mutateDocuments(email, (current) =>
    upsertStoredDocument(current, {
      condominiumId: expense.condominiumId,
      kind: "invoice",
      title: expense.supplier,
      subtitle: expense.category,
      date: String(expense.date).slice(0, 10),
      file: expense.invoice,
      source: "finance",
      sourceId: expense.id,
      visibility: "manager",
    }),
  );
}

/**
 * Dual-write assembly minutes into the documents catalogue when the
 * assembly record changes (file and/or narrative).
 */
export function syncAssemblyMinutesDocument(
  email: string,
  assembly: Assembly,
): void {
  const hasFile = Boolean(assembly.minutes.file?.trim());
  const hasText = Boolean(assembly.minutes.text?.trim());
  if (!hasFile && !hasText) return;
  mutateDocuments(email, (current) =>
    upsertStoredDocument(current, {
      condominiumId: assembly.condominiumId,
      kind: "assembly-minutes",
      title: assembly.title,
      subtitle: assembly.type,
      date: String(assembly.scheduledDate).slice(0, 10),
      file: assembly.minutes.file,
      textOnly: !hasFile && hasText,
      source: "assemblies",
      sourceId: assembly.id,
      visibility: "portal",
    }),
  );
}

/**
 * Dual-write a works quote PDF into the documents catalogue.
 */
export function syncWorksQuoteDocument(
  email: string,
  project: WorksProject,
  quote: WorksQuote,
): void {
  mutateDocuments(email, (current) =>
    upsertStoredDocument(current, {
      condominiumId: project.condominiumId,
      kind: "works-quote",
      title: project.title,
      subtitle: project.number,
      date: String(quote.receivedAt).slice(0, 10),
      file: quote.document,
      source: "works",
      sourceId: formatWorksQuoteSourceId(project.id, quote.id),
      visibility: "manager",
    }),
  );
}

/**
 * Dual-write core property files into the documents catalogue when the
 * condominium record changes.
 */
export function syncCorePropertyDocuments(
  email: string,
  condominium: {
    id: string;
    name: string;
    propertyRegistryNumber?: string;
    deedDate?: string | Date | null;
    constitutiveTitle: string | null;
    internalRegulations: {
      version: string;
      date: string | Date;
      file: string | null;
    };
  },
): void {
  const deedDate = condominium.deedDate
    ? String(condominium.deedDate).slice(0, 10)
    : null;
  mutateDocuments(email, (current) => {
    let next = upsertStoredDocument(current, {
      condominiumId: condominium.id,
      kind: "constitutive-title",
      title: condominium.propertyRegistryNumber || condominium.name,
      date: deedDate,
      file: condominium.constitutiveTitle,
      source: "property",
      sourceId: condominium.id,
      visibility: "portal",
    });
    next = upsertStoredDocument(next, {
      condominiumId: condominium.id,
      kind: "internal-regulations",
      title: condominium.internalRegulations.version
        ? `v${condominium.internalRegulations.version}`
        : condominium.name,
      date: String(condominium.internalRegulations.date).slice(0, 10),
      file: condominium.internalRegulations.file,
      source: "property",
      sourceId: condominium.id,
      visibility: "portal",
    });
    return next;
  });
}

function toPortalDocument(doc: ManagerDocument): PortalDocument | null {
  if (!PORTAL_KINDS.has(doc.kind as PortalDocumentKind)) return null;
  if (doc.visibility === "manager") return null;
  if (doc.kind === "general" && doc.visibility !== "portal") return null;
  return {
    id: doc.id,
    kind: doc.kind as PortalDocumentKind,
    title: doc.title,
    subtitle: doc.subtitle,
    date: doc.date,
    file: doc.file,
  };
}

/** Portal-facing document list for one condominium (shared with manager catalogue). */
export function listPortalDocuments(
  hostEmail: string,
  condominiumId: string,
): PortalDocument[] {
  return listManagerDocuments(hostEmail, condominiumId)
    .map(toPortalDocument)
    .filter((doc): doc is PortalDocument => doc != null);
}

export type { StoredDocument, DocumentsState };
