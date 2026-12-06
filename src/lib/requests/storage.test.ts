import { describe, expect, it } from "vitest";
import { UserRole } from "@/app/types";
import {
  cancelRequest,
  hasFacilityBookingConflict,
  validateRequestInput,
} from "./storage";
import type { RequestsState, ResidentRequest } from "./types";

const baseRequest = (
  overrides: Partial<ResidentRequest> = {},
): ResidentRequest => ({
  id: "req-1",
  condominiumId: "1",
  ownerId: "1",
  requesterEmail: "owner@condoai.pt",
  requesterName: "Ana Sofia Martins",
  unit: "A-101",
  type: "general",
  subject: "Pedido",
  notes: "Detalhe",
  facility: null,
  requestedDate: null,
  endDate: null,
  timeSlot: null,
  status: "pending",
  responseNote: null,
  createdAt: "2026-11-01T10:00:00.000Z",
  updatedAt: "2026-11-01T10:00:00.000Z",
  ...overrides,
});

describe("validateRequestInput", () => {
  it("accepts a facility booking with date and facility", () => {
    expect(
      validateRequestInput(
        {
          type: "facility-booking",
          facility: "sports-court",
          requestedDate: "2026-12-15",
          timeSlot: "18:00-19:00",
          notes: "Treino",
        },
        UserRole.Resident,
      ),
    ).toMatchObject({
      type: "facility-booking",
      facility: "sports-court",
      requestedDate: "2026-12-15",
      timeSlot: "18:00-19:00",
    });
  });

  it("rejects sale-statement for tenants", () => {
    expect(() =>
      validateRequestInput(
        { type: "sale-statement", requestedDate: "2026-12-01" },
        UserRole.Tenant,
      ),
    ).toThrow("forbidden");
  });

  it("rejects staff for every type", () => {
    expect(() =>
      validateRequestInput({ type: "general", subject: "X", notes: "Y" }, UserRole.Staff),
    ).toThrow("forbidden");
  });

  it("requires subject and notes for general", () => {
    expect(() =>
      validateRequestInput({ type: "general", subject: "Hi" }, UserRole.Resident),
    ).toThrow("badRequest");
  });
});

describe("hasFacilityBookingConflict", () => {
  it("detects the same facility, date, and time slot", () => {
    const existing = [
      baseRequest({
        type: "facility-booking",
        facility: "pool",
        requestedDate: "2026-12-20",
        timeSlot: "10:00-11:00",
        status: "pending",
      }),
    ];
    expect(
      hasFacilityBookingConflict(existing, {
        condominiumId: "1",
        facility: "pool",
        requestedDate: "2026-12-20",
        timeSlot: "10:00-11:00",
      }),
    ).toBe(true);
  });

  it("allows a different slot on the same day", () => {
    const existing = [
      baseRequest({
        type: "facility-booking",
        facility: "pool",
        requestedDate: "2026-12-20",
        timeSlot: "10:00-11:00",
        status: "approved",
      }),
    ];
    expect(
      hasFacilityBookingConflict(existing, {
        condominiumId: "1",
        facility: "pool",
        requestedDate: "2026-12-20",
        timeSlot: "11:00-12:00",
      }),
    ).toBe(false);
  });

  it("ignores cancelled and rejected bookings", () => {
    const existing = [
      baseRequest({
        type: "facility-booking",
        facility: "gym",
        requestedDate: "2026-12-21",
        timeSlot: null,
        status: "cancelled",
      }),
    ];
    expect(
      hasFacilityBookingConflict(existing, {
        condominiumId: "1",
        facility: "gym",
        requestedDate: "2026-12-21",
        timeSlot: null,
      }),
    ).toBe(false);
  });
});

describe("cancelRequest", () => {
  it("cancels pending requests", () => {
    const state: RequestsState = { requests: [baseRequest()] };
    const next = cancelRequest(state, "req-1", "2026-11-02T12:00:00.000Z");
    expect(next.requests[0]?.status).toBe("cancelled");
    expect(next.requests[0]?.updatedAt).toBe("2026-11-02T12:00:00.000Z");
  });

  it("refuses completed requests", () => {
    const state: RequestsState = {
      requests: [baseRequest({ status: "completed" })],
    };
    expect(() =>
      cancelRequest(state, "req-1", "2026-11-02T12:00:00.000Z"),
    ).toThrow("requestNotCancellable");
  });

  it("throws when the id is missing", () => {
    expect(() =>
      cancelRequest({ requests: [] }, "missing", "2026-11-02T12:00:00.000Z"),
    ).toThrow("requestNotFound");
  });
});
