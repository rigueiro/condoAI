export const MANAGER_DOCUMENT_KINDS = [
  "constitutive-title",
  "internal-regulations",
  "assembly-minutes",
  "insurance",
  "certificate",
  "invoice",
  "maintenance-contract",
  "works-quote",
  "general",
] as const;

export type ManagerDocumentKind = (typeof MANAGER_DOCUMENT_KINDS)[number];

export type DocumentsTab = "all" | ManagerDocumentKind;

export const DOCUMENT_TAB_KEYS: DocumentsTab[] = [
  "all",
  ...MANAGER_DOCUMENT_KINDS,
];

export type DocumentSource =
  | "property"
  | "compliance"
  | "assemblies"
  | "finance"
  | "operations"
  | "works"
  | "documents";

export type DocumentVisibility = "manager" | "portal";

export type ManagerDocument = {
  id: string;
  kind: ManagerDocumentKind;
  condominiumId: string;
  title: string;
  subtitle: string | null;
  date: string | null;
  file: string | null;
  source: DocumentSource;
  sourceId: string | null;
  /** Minutes recorded as text without an uploaded file. */
  textOnly?: boolean;
  /** Present when the row is backed by the documents store. */
  visibility?: DocumentVisibility;
  persisted?: boolean;
};

/** First-class document row persisted in the workspace store. */
export type StoredDocument = {
  id: string;
  condominiumId: string;
  kind: ManagerDocumentKind;
  title: string;
  subtitle: string | null;
  date: string | null;
  file: string | null;
  textOnly?: boolean;
  source: DocumentSource;
  sourceId: string | null;
  visibility: DocumentVisibility;
  createdAt: string;
  updatedAt: string;
};

export type DocumentsState = {
  documents: StoredDocument[];
};

export const EMPTY_DOCUMENTS: DocumentsState = { documents: [] };

export type UpsertStoredDocumentInput = {
  id?: string;
  condominiumId: string;
  kind: ManagerDocumentKind;
  title: string;
  subtitle?: string | null;
  date?: string | null;
  file?: string | null;
  textOnly?: boolean;
  source?: DocumentSource;
  sourceId?: string | null;
  visibility?: DocumentVisibility;
};

export function isManagerDocumentKind(value: string): value is ManagerDocumentKind {
  return (MANAGER_DOCUMENT_KINDS as readonly string[]).includes(value);
}

export function isDocumentVisibility(value: string): value is DocumentVisibility {
  return value === "manager" || value === "portal";
}
