/** Composite sourceId for works quotes in the document archive. */
export function formatWorksQuoteSourceId(
  projectId: string,
  quoteId: string,
): string {
  return `${projectId}:${quoteId}`;
}

export function parseWorksQuoteSourceId(
  sourceId: string,
): { projectId: string; quoteId: string } | null {
  const sep = sourceId.indexOf(":");
  if (sep <= 0 || sep === sourceId.length - 1) return null;
  const projectId = sourceId.slice(0, sep);
  const quoteId = sourceId.slice(sep + 1);
  if (!projectId || !quoteId || quoteId.includes(":")) return null;
  return { projectId, quoteId };
}

export function worksProjectIdFromSourceId(sourceId: string): string {
  const parsed = parseWorksQuoteSourceId(sourceId);
  return parsed?.projectId ?? sourceId;
}
