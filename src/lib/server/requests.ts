import { isDemoEmail } from "@/lib/auth/constants";
import {
  cancelRequest,
  updateRequestStatus,
  upsertRequest,
} from "@/lib/requests/storage";
import {
  EMPTY_REQUESTS,
  type RequestsState,
  type ResidentRequest,
  type ResidentRequestStatus,
} from "@/lib/requests/types";
import { buildDemoRequests } from "./demo";
import { readStore, writeStore } from "./store";

function normalizeRequest(request: ResidentRequest): ResidentRequest {
  return {
    ...request,
    ownerId: request.ownerId ?? null,
    unit: request.unit ?? null,
    facility: request.facility ?? null,
    requestedDate: request.requestedDate ?? null,
    endDate: request.endDate ?? null,
    timeSlot: request.timeSlot ?? null,
    responseNote: request.responseNote ?? null,
    subject: request.subject ?? "",
    notes: request.notes ?? "",
  };
}

function normalizeRequests(parsed: RequestsState): RequestsState {
  return {
    requests: Array.isArray(parsed.requests)
      ? parsed.requests.map(normalizeRequest)
      : [],
  };
}

function loadRequests(email: string): {
  key: string;
  state: RequestsState;
} {
  const key = email.trim().toLowerCase();
  const existing = readStore().requests[key];
  if (existing) {
    return { key, state: normalizeRequests(existing) };
  }
  if (isDemoEmail(key)) {
    return { key, state: buildDemoRequests() };
  }
  return { key, state: { ...EMPTY_REQUESTS } };
}

/** Load requests. Demo fixtures are in-memory until a mutation persists them. */
export function getRequests(email: string): RequestsState {
  return loadRequests(email).state;
}

/** Single read→mutate→write, including first-touch demo seed. */
function mutateRequests(
  email: string,
  mutator: (current: RequestsState) => RequestsState,
): RequestsState {
  const { key, state } = loadRequests(email);
  const next = normalizeRequests(mutator(state));
  const store = readStore();
  store.requests[key] = next;
  writeStore(store);
  return next;
}

export function putRequest(
  email: string,
  request: ResidentRequest,
): RequestsState {
  const withId = request.id
    ? request
    : { ...request, id: crypto.randomUUID() };
  return mutateRequests(email, (current) => upsertRequest(current, withId));
}

export function cancelResidentRequest(
  email: string,
  id: string,
  updatedAt: string,
): RequestsState {
  return mutateRequests(email, (current) =>
    cancelRequest(current, id, updatedAt),
  );
}

export function setRequestStatus(
  email: string,
  id: string,
  status: ResidentRequestStatus,
  responseNote: string | null | undefined,
  updatedAt = new Date().toISOString(),
): RequestsState {
  return mutateRequests(email, (current) =>
    updateRequestStatus(current, id, status, responseNote, updatedAt),
  );
}
