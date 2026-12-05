import { describe, expect, it } from "vitest";
import type { Occurrence } from "@/types";
import {
  applyOccurrenceStatus,
  canTransitionOccurrence,
  nextOccurrenceStatuses,
} from "./status";

const base: Occurrence = {
  id: "o1",
  condominiumId: "1",
  ownerId: "1",
  title: "Test",
  description: "Desc",
  category: "OTHER",
  unit: "A-101",
  dateTime: "2026-11-01T10:00:00.000Z",
  status: "Open",
  priority: "MEDIUM",
  vendorId: null,
  assignedTo: null,
  photos: [],
  comments: [],
  history: [],
};

describe("occurrence status transitions", () => {
  it("lists triage next steps from Open", () => {
    expect(nextOccurrenceStatuses("Open")).toContain("Acknowledged");
    expect(nextOccurrenceStatuses("Open")).toContain("InProgress");
    expect(nextOccurrenceStatuses("Closed")).toEqual([]);
  });

  it("blocks illegal jumps", () => {
    expect(canTransitionOccurrence("Open", "Closed")).toBe(false);
    expect(canTransitionOccurrence("Resolved", "Closed")).toBe(true);
  });

  it("applies a valid transition with history", () => {
    const next = applyOccurrenceStatus(base, "Acknowledged", "Manager");
    expect(next.status).toBe("Acknowledged");
    expect(next.history).toHaveLength(1);
    expect(next.history[0]?.action).toBe("status:Open->Acknowledged");
    expect(next.history[0]?.author).toBe("Manager");
  });

  it("rejects illegal transitions", () => {
    expect(() => applyOccurrenceStatus(base, "Closed", "Manager")).toThrow(
      "invalidTransition",
    );
  });
});
