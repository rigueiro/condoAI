import type { ResidentRequest, ResidentRequestStatus } from "./types";

const NOTIFY_STATUSES = new Set<ResidentRequestStatus>([
  "in-review",
  "approved",
  "completed",
  "rejected",
]);

export function shouldNotifyRequestStatusChange(
  previous: ResidentRequestStatus,
  next: ResidentRequestStatus,
): boolean {
  return previous !== next && NOTIFY_STATUSES.has(next);
}

export function requestDisplayTitle(
  request: ResidentRequest,
  translateType: (type: ResidentRequest["type"]) => string,
  translateFacility: (facility: NonNullable<ResidentRequest["facility"]>) => string,
): string {
  if (request.subject.trim()) return request.subject.trim();
  if (request.type === "facility-booking" && request.facility) {
    return `${translateType(request.type)} · ${translateFacility(request.facility)}`;
  }
  return translateType(request.type);
}
