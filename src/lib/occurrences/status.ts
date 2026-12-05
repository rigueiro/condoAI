import type { Occurrence, OccurrenceStatus } from "@/types";

/** Allowed next statuses from each workflow state (manager triage). */
export const OCCURRENCE_TRANSITIONS: Record<
  OccurrenceStatus,
  readonly OccurrenceStatus[]
> = {
  Open: [
    "Acknowledged",
    "InProgress",
    "Scheduled",
    "OnHold",
    "Cancelled",
    "Rejected",
  ],
  Acknowledged: [
    "InProgress",
    "Scheduled",
    "WaitingForResident",
    "OnHold",
    "Cancelled",
  ],
  InProgress: [
    "WaitingForResident",
    "Scheduled",
    "OnHold",
    "Resolved",
    "Cancelled",
  ],
  WaitingForResident: ["InProgress", "OnHold", "Resolved", "Cancelled"],
  Scheduled: ["InProgress", "OnHold", "Resolved", "Cancelled"],
  OnHold: ["InProgress", "Scheduled", "WaitingForResident", "Cancelled"],
  Resolved: ["Closed", "InProgress"],
  Closed: [],
  Cancelled: ["Open"],
  Rejected: ["Open"],
};

export function nextOccurrenceStatuses(
  status: OccurrenceStatus,
): readonly OccurrenceStatus[] {
  return OCCURRENCE_TRANSITIONS[status] ?? [];
}

export function canTransitionOccurrence(
  from: OccurrenceStatus,
  to: OccurrenceStatus,
): boolean {
  if (from === to) return true;
  return nextOccurrenceStatuses(from).includes(to);
}

/**
 * Applies a status change and appends a history row. Throws `invalidTransition`
 * when the move is not allowed (except no-op same status).
 */
export function applyOccurrenceStatus(
  occurrence: Occurrence,
  nextStatus: OccurrenceStatus,
  author: string,
  at = new Date().toISOString(),
): Occurrence {
  if (occurrence.status === nextStatus) return occurrence;
  if (!canTransitionOccurrence(occurrence.status, nextStatus)) {
    throw new Error("invalidTransition");
  }
  return {
    ...occurrence,
    status: nextStatus,
    history: [
      ...occurrence.history,
      {
        action: `status:${occurrence.status}->${nextStatus}`,
        date: at,
        author,
      },
    ],
  };
}
