import type { Portfolio } from "./types";

/**
 * Condominium ids are supplied by the client, but the portal resolves a
 * member's condominium by id alone across all hosts. An id must therefore
 * belong to exactly one workspace.
 *
 * Returns true when `condominiumId` is already used by a workspace other than
 * `workspaceKey` (including the demo fixtures, whose ids are `"1"`..`"5"`).
 */
export function isCondominiumIdTaken(
  portfolios: Record<string, Pick<Portfolio, "condominiums">>,
  workspaceKey: string,
  condominiumId: string,
  reservedIds: ReadonlySet<string> = new Set(),
): boolean {
  if (reservedIds.has(condominiumId)) return true;
  return Object.entries(portfolios).some(
    ([host, portfolio]) =>
      host !== workspaceKey &&
      (portfolio.condominiums ?? []).some((c) => c.id === condominiumId),
  );
}
