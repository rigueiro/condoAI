import type { OccurrenceStatus } from "@/types";

const NOTIFY_STATUSES = new Set<OccurrenceStatus>([
  "Acknowledged",
  "InProgress",
  "WaitingForResident",
  "Scheduled",
  "Resolved",
  "Closed",
  "Rejected",
  "Cancelled",
]);

export function shouldNotifyOccurrenceStatusChange(
  previous: OccurrenceStatus,
  next: OccurrenceStatus,
): boolean {
  return previous !== next && NOTIFY_STATUSES.has(next);
}
