import { describe, expect, it } from "vitest";
import {
  requestDisplayTitle,
  shouldNotifyRequestStatusChange,
} from "./presentation";
import type { ResidentRequest } from "./types";

describe("shouldNotifyRequestStatusChange", () => {
  it("notifies only when status moves into a notify state", () => {
    expect(shouldNotifyRequestStatusChange("pending", "in-review")).toBe(true);
    expect(shouldNotifyRequestStatusChange("in-review", "completed")).toBe(
      true,
    );
    expect(shouldNotifyRequestStatusChange("pending", "pending")).toBe(false);
    expect(shouldNotifyRequestStatusChange("completed", "pending")).toBe(
      false,
    );
  });
});

describe("requestDisplayTitle", () => {
  it("prefers subject, then typed facility booking", () => {
    const base = {
      id: "1",
      condominiumId: "c1",
      ownerId: null,
      requesterEmail: "a@example.com",
      requesterName: "Ana",
      unit: "A",
      type: "facility-booking",
      subject: "",
      notes: "",
      facility: "pool",
      requestedDate: null,
      endDate: null,
      timeSlot: null,
      status: "pending",
      responseNote: null,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    } satisfies ResidentRequest;

    expect(
      requestDisplayTitle(
        base,
        () => "Booking",
        () => "Pool",
      ),
    ).toBe("Booking · Pool");

    expect(
      requestDisplayTitle(
        { ...base, subject: "Aniversário" },
        () => "Booking",
        () => "Pool",
      ),
    ).toBe("Aniversário");
  });
});
