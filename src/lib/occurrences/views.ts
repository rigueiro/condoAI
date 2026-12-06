import type { Occurrence, OccurrencePriority, OccurrenceStatus } from "@/types";

const OPEN_STATUSES = new Set<OccurrenceStatus>([
  "Open",
  "Acknowledged",
  "InProgress",
  "WaitingForResident",
  "Scheduled",
  "OnHold",
]);

const PRIORITY_RANK: Record<OccurrencePriority, number> = {
  URGENT: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

export function isOpenOccurrenceStatus(status: OccurrenceStatus): boolean {
  return OPEN_STATUSES.has(status);
}

export type OccurrenceAttentionItem = {
  id: string;
  condominiumId: string;
  condominiumName: string;
  title: string;
  status: OccurrenceStatus;
  priority: OccurrencePriority;
  href: string;
  urgency: "overdue" | "due-soon";
};

/** Open ocorrências that still need manager triage, urgent first. */
export function buildOccurrenceAttentionItems(
  occurrences: Occurrence[],
  condominiums: { id: string; name: string }[],
  limit = 8,
): OccurrenceAttentionItem[] {
  const condoById = new Map(condominiums.map((row) => [row.id, row.name]));
  return occurrences
    .filter((row) => isOpenOccurrenceStatus(row.status))
    .map((row) => ({
      id: row.id,
      condominiumId: row.condominiumId,
      condominiumName: condoById.get(row.condominiumId) ?? row.condominiumId,
      title: row.title,
      status: row.status,
      priority: row.priority,
      href: `/occurrences/${row.id}`,
      urgency:
        row.priority === "URGENT" || row.priority === "HIGH"
          ? ("overdue" as const)
          : ("due-soon" as const),
    }))
    .sort((a, b) => {
      const rank = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (rank !== 0) return rank;
      return a.title.localeCompare(b.title);
    })
    .slice(0, limit);
}
