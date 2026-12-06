import type { CondoAssignableRole } from "@/lib/memberships/types";
import { canRoleSubmitRequestType } from "./catalog";
import {
  isBookableFacility,
  isResidentRequestStatus,
  isResidentRequestType,
  type BookableFacility,
  type RequestsState,
  type ResidentRequest,
  type ResidentRequestStatus,
  type ResidentRequestType,
} from "./types";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const CANCELLABLE_STATUSES = new Set<ResidentRequestStatus>([
  "pending",
  "in-review",
]);

const FACILITY_BOOKING_INACTIVE = new Set<ResidentRequestStatus>([
  "cancelled",
  "rejected",
]);

function trimString(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

function optionalIsoDate(value: unknown): string | null | "invalid" {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") return "invalid";
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!ISO_DATE_RE.test(trimmed)) return "invalid";
  const parsed = Date.parse(`${trimmed}T00:00:00Z`);
  return Number.isNaN(parsed) ? "invalid" : trimmed;
}

export interface ValidatedRequestInput {
  type: ResidentRequestType;
  unit: string | null;
  subject: string;
  notes: string;
  facility: BookableFacility | null;
  requestedDate: string | null;
  endDate: string | null;
  timeSlot: string | null;
}

/** Validates and normalizes portal request creation payload. Throws camelCase error codes. */
export function validateRequestInput(
  input: {
    type?: unknown;
    unit?: unknown;
    subject?: unknown;
    notes?: unknown;
    facility?: unknown;
    requestedDate?: unknown;
    endDate?: unknown;
    timeSlot?: unknown;
  },
  role: CondoAssignableRole,
): ValidatedRequestInput {
  if (!isResidentRequestType(input.type)) throw new Error("badRequest");
  if (!canRoleSubmitRequestType(role, input.type)) throw new Error("forbidden");

  const unit = trimString(input.unit, 80) || null;
  const subject = trimString(input.subject, 160);
  const notes = trimString(input.notes, 2000);
  const timeSlot = trimString(input.timeSlot, 80) || null;

  const requestedDate = optionalIsoDate(input.requestedDate);
  if (requestedDate === "invalid") throw new Error("invalidDate");
  const endDate = optionalIsoDate(input.endDate);
  if (endDate === "invalid") throw new Error("invalidDate");
  if (requestedDate && endDate && endDate < requestedDate) {
    throw new Error("invalidDate");
  }

  let facility: BookableFacility | null = null;
  if (input.type === "facility-booking") {
    if (!isBookableFacility(input.facility)) throw new Error("badRequest");
    if (!requestedDate) throw new Error("badRequest");
    facility = input.facility;
  }

  if (input.type === "access-credentials" && !subject) {
    throw new Error("badRequest");
  }

  if (input.type === "unit-works" && (!requestedDate || !notes)) {
    throw new Error("badRequest");
  }

  if (input.type === "move-in-out" && !requestedDate) {
    throw new Error("badRequest");
  }

  if (input.type === "general" && (!subject || !notes)) {
    throw new Error("badRequest");
  }

  return {
    type: input.type,
    unit,
    subject,
    notes,
    facility,
    requestedDate,
    endDate: input.type === "unit-works" ? endDate : null,
    timeSlot:
      input.type === "facility-booking" || input.type === "move-in-out"
        ? timeSlot
        : null,
  };
}

export function upsertRequest(
  state: RequestsState,
  request: ResidentRequest,
): RequestsState {
  const index = state.requests.findIndex((item) => item.id === request.id);
  if (index === -1) {
    return { requests: [request, ...state.requests] };
  }
  const next = state.requests.slice();
  next[index] = request;
  return { requests: next };
}

export function updateRequestStatus(
  state: RequestsState,
  id: string,
  status: unknown,
  responseNote: unknown,
  updatedAt: string,
): RequestsState {
  if (!isResidentRequestStatus(status)) throw new Error("badRequest");
  const target = state.requests.find((item) => item.id === id);
  if (!target) throw new Error("requestNotFound");

  if (
    target.type === "facility-booking" &&
    !FACILITY_BOOKING_INACTIVE.has(status)
  ) {
    assertNoFacilityBookingConflict(state.requests, {
      condominiumId: target.condominiumId,
      facility: target.facility,
      requestedDate: target.requestedDate,
      timeSlot: target.timeSlot,
      excludeId: target.id,
    });
  }

  const note =
    responseNote === undefined
      ? target.responseNote
      : trimString(responseNote, 2000) || null;

  return upsertRequest(state, {
    ...target,
    status,
    responseNote: note,
    updatedAt,
  });
}

export function cancelRequest(
  state: RequestsState,
  id: string,
  updatedAt: string,
): RequestsState {
  const target = state.requests.find((item) => item.id === id);
  if (!target) throw new Error("requestNotFound");
  if (!CANCELLABLE_STATUSES.has(target.status)) {
    throw new Error("requestNotCancellable");
  }
  return upsertRequest(state, {
    ...target,
    status: "cancelled",
    updatedAt,
  });
}

export function isOpenRequestStatus(status: ResidentRequestStatus): boolean {
  return status === "pending" || status === "in-review";
}

function normalizeTimeSlot(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/** True when another active booking holds the same facility/date/slot. */
export function hasFacilityBookingConflict(
  existing: ResidentRequest[],
  candidate: {
    condominiumId: string;
    facility: BookableFacility | null;
    requestedDate: string | null;
    timeSlot: string | null;
    excludeId?: string | null;
  },
): boolean {
  if (!candidate.facility || !candidate.requestedDate) return false;
  const slot = normalizeTimeSlot(candidate.timeSlot);
  return existing.some((row) => {
    if (candidate.excludeId && row.id === candidate.excludeId) return false;
    if (row.type !== "facility-booking") return false;
    if (FACILITY_BOOKING_INACTIVE.has(row.status)) return false;
    if (row.condominiumId !== candidate.condominiumId) return false;
    if (row.facility !== candidate.facility) return false;
    if (row.requestedDate !== candidate.requestedDate) return false;
    const existingSlot = normalizeTimeSlot(row.timeSlot);
    if (!slot || !existingSlot) return true;
    return existingSlot === slot;
  });
}

export function assertNoFacilityBookingConflict(
  existing: ResidentRequest[],
  candidate: {
    condominiumId: string;
    facility: BookableFacility | null;
    requestedDate: string | null;
    timeSlot: string | null;
    excludeId?: string | null;
  },
): void {
  if (hasFacilityBookingConflict(existing, candidate)) {
    throw new Error("bookingConflict");
  }
}
