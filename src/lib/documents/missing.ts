import type { ManagerDocument, ManagerDocumentKind } from "./types";

/** Kinds that can be shared with the portal when a file is attached. */
const PORTAL_ATTACH_KINDS = new Set<ManagerDocumentKind>([
  "constitutive-title",
  "internal-regulations",
  "assembly-minutes",
  "certificate",
  "insurance",
  "general",
]);

/** Projected or stored rows that still need a binary file. */
export function isMissingDocumentFile(doc: ManagerDocument): boolean {
  if (doc.file) return false;
  if (doc.textOnly) return false;
  return true;
}

export function countMissingDocumentFiles(docs: ManagerDocument[]): number {
  return docs.filter(isMissingDocumentFile).length;
}

export function defaultVisibilityForAttach(
  kind: ManagerDocumentKind,
): "portal" | "manager" {
  return PORTAL_ATTACH_KINDS.has(kind) ? "portal" : "manager";
}

/**
 * Attach is allowed for missing domain-linked or free uploads.
 * Core property files use the portfolio modal; domain-linked kinds
 * (certificates, contracts, invoices, minutes, works quotes) reverse
 * dual-write into the source module on upsert.
 */
export function canAttachArchiveFile(doc: ManagerDocument): boolean {
  if (!isMissingDocumentFile(doc)) return false;
  if (doc.source === "property") return false;
  return Boolean(doc.sourceId) || doc.source === "documents";
}
