import type {
  DocumentsState,
  ManagerDocument,
  StoredDocument,
  UpsertStoredDocumentInput,
} from "./types";
import { EMPTY_DOCUMENTS } from "./types";

export function relatedDocumentKey(doc: {
  source: string;
  sourceId: string | null;
  kind: string;
}): string | null {
  if (!doc.sourceId || doc.source === "documents") return null;
  return `${doc.source}:${doc.sourceId}:${doc.kind}`;
}

export function normalizeStoredDocument(doc: StoredDocument): StoredDocument {
  return {
    id: doc.id,
    condominiumId: doc.condominiumId,
    kind: doc.kind,
    title: doc.title ?? "",
    subtitle: doc.subtitle ?? null,
    date: doc.date ? String(doc.date).slice(0, 10) : null,
    file: doc.file ?? null,
    textOnly: Boolean(doc.textOnly) && !doc.file,
    source: doc.source ?? "documents",
    sourceId: doc.sourceId ?? null,
    visibility: doc.visibility === "portal" ? "portal" : "manager",
    createdAt: doc.createdAt ?? new Date().toISOString(),
    updatedAt: doc.updatedAt ?? doc.createdAt ?? new Date().toISOString(),
  };
}

export function normalizeDocumentsState(
  parsed: DocumentsState | null | undefined,
): DocumentsState {
  if (!parsed || !Array.isArray(parsed.documents)) {
    return { ...EMPTY_DOCUMENTS };
  }
  return {
    documents: parsed.documents.map(normalizeStoredDocument),
  };
}

export function storedToManagerDocument(doc: StoredDocument): ManagerDocument {
  return {
    id: doc.id,
    kind: doc.kind,
    condominiumId: doc.condominiumId,
    title: doc.title,
    subtitle: doc.subtitle,
    date: doc.date,
    file: doc.file,
    textOnly: doc.textOnly,
    source: doc.source,
    sourceId: doc.sourceId,
    visibility: doc.visibility,
    persisted: true,
  };
}

function sortDocuments(documents: ManagerDocument[]): ManagerDocument[] {
  return [...documents].sort((a, b) => {
    const dateA = a.date ?? "";
    const dateB = b.date ?? "";
    if (dateA !== dateB) return dateB.localeCompare(dateA);
    return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
  });
}

/**
 * Merge domain projections with first-class stored rows.
 * Related stored docs overlay matching projected rows; standalone docs are appended.
 */
export function mergeDocumentArchive(
  projected: ManagerDocument[],
  stored: StoredDocument[],
): ManagerDocument[] {
  const byRelated = new Map<string, StoredDocument>();
  const standalone: StoredDocument[] = [];

  for (const doc of stored) {
    const key = relatedDocumentKey(doc);
    if (key) byRelated.set(key, doc);
    else standalone.push(doc);
  }

  const used = new Set<string>();
  const merged: ManagerDocument[] = projected.map((row) => {
    const key = relatedDocumentKey(row);
    if (!key) return row;
    const overlay = byRelated.get(key);
    if (!overlay) return row;
    used.add(key);
    return {
      ...row,
      title: overlay.title.trim() || row.title,
      subtitle: overlay.subtitle ?? row.subtitle,
      date: overlay.date ?? row.date,
      file: overlay.file ?? row.file,
      textOnly: overlay.file
        ? false
        : Boolean(overlay.textOnly ?? row.textOnly),
      visibility: overlay.visibility,
      persisted: true,
    };
  });

  for (const [key, doc] of byRelated) {
    if (used.has(key)) continue;
    merged.push(storedToManagerDocument(doc));
  }
  for (const doc of standalone) {
    merged.push(storedToManagerDocument(doc));
  }

  return sortDocuments(merged);
}

export function upsertStoredDocument(
  state: DocumentsState,
  input: UpsertStoredDocumentInput,
  now = new Date().toISOString(),
): DocumentsState {
  const id = input.id?.trim() || crypto.randomUUID();
  const existing = state.documents.find((row) => row.id === id);
  const relatedKey =
    input.sourceId && input.source && input.source !== "documents"
      ? `${input.source}:${input.sourceId}:${input.kind}`
      : null;

  const byRelated = relatedKey
    ? state.documents.find(
        (row) => relatedDocumentKey(row) === relatedKey && row.id !== id,
      )
    : undefined;

  const base = existing ?? byRelated;
  const next: StoredDocument = normalizeStoredDocument({
    id: base?.id ?? id,
    condominiumId: input.condominiumId,
    kind: input.kind,
    title: input.title.trim(),
    subtitle: input.subtitle ?? null,
    date: input.date ?? null,
    file: input.file ?? null,
    textOnly: input.textOnly,
    source: input.source ?? "documents",
    sourceId: input.sourceId ?? null,
    visibility: input.visibility ?? base?.visibility ?? "manager",
    createdAt: base?.createdAt ?? now,
    updatedAt: now,
  });

  const without = state.documents.filter(
    (row) =>
      row.id !== next.id &&
      !(relatedKey && relatedDocumentKey(row) === relatedKey),
  );
  return { documents: [next, ...without] };
}

export function removeStoredDocument(
  state: DocumentsState,
  id: string,
): DocumentsState {
  return {
    documents: state.documents.filter((row) => row.id !== id),
  };
}
