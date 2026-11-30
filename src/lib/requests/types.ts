export const RESIDENT_REQUEST_TYPES = [
  "sale-statement",
  "facility-booking",
  "access-credentials",
  "unit-works",
  "move-in-out",
  "general",
] as const;

export type ResidentRequestType = (typeof RESIDENT_REQUEST_TYPES)[number];

export const BOOKABLE_FACILITIES = [
  "sports-court",
  "tennis-court",
  "condo-room",
  "terrace",
  "pool",
  "gym",
  "other",
] as const;

export type BookableFacility = (typeof BOOKABLE_FACILITIES)[number];

export const REQUEST_STATUSES = [
  "pending",
  "in-review",
  "approved",
  "completed",
  "rejected",
  "cancelled",
] as const;

export type ResidentRequestStatus = (typeof REQUEST_STATUSES)[number];

export interface ResidentRequest {
  id: string;
  condominiumId: string;
  ownerId: string | null;
  requesterEmail: string;
  requesterName: string;
  unit: string | null;
  type: ResidentRequestType;
  /** Optional custom subject (required for access-credentials and general). */
  subject: string;
  notes: string;
  /** Bookable common area (facility-booking only). */
  facility: BookableFacility | null;
  /** ISO YYYY-MM-DD (deed date, booking date, works start, move date). */
  requestedDate: string | null;
  /** Optional ISO YYYY-MM-DD end date (unit-works). */
  endDate: string | null;
  /** Preferred time slot (facility-booking / move-in-out). */
  timeSlot: string | null;
  status: ResidentRequestStatus;
  responseNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RequestsState {
  requests: ResidentRequest[];
}

export const EMPTY_REQUESTS: RequestsState = {
  requests: [],
};

export function isResidentRequestType(
  value: unknown,
): value is ResidentRequestType {
  return (
    typeof value === "string" &&
    (RESIDENT_REQUEST_TYPES as readonly string[]).includes(value)
  );
}

export function isBookableFacility(value: unknown): value is BookableFacility {
  return (
    typeof value === "string" &&
    (BOOKABLE_FACILITIES as readonly string[]).includes(value)
  );
}

export function isResidentRequestStatus(
  value: unknown,
): value is ResidentRequestStatus {
  return (
    typeof value === "string" &&
    (REQUEST_STATUSES as readonly string[]).includes(value)
  );
}
