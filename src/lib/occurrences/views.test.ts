import { describe, expect, it } from "vitest";
import type { Occurrence } from "@/types";
import {
  buildOccurrenceAttentionItems,
  isOpenOccurrenceStatus,
} from "./views";

function occurrence(
  overrides: Partial<Occurrence> & Pick<Occurrence, "id" | "status" | "priority">,
): Occurrence {
  return {
    condominiumId: "c1",
    ownerId: null,
    title: "Infiltração",
    description: "",
    category: "LEAK_WATER_DAMAGE",
    unit: "A",
    dateTime: "2026-01-01",
    vendorId: null,
    assignedTo: null,
    photos: [],
    comments: [],
    history: [],
    ...overrides,
  };
}

describe("isOpenOccurrenceStatus", () => {
  it("treats resolved statuses as closed", () => {
    expect(isOpenOccurrenceStatus("Open")).toBe(true);
    expect(isOpenOccurrenceStatus("Resolved")).toBe(false);
    expect(isOpenOccurrenceStatus("Closed")).toBe(false);
  });
});

describe("buildOccurrenceAttentionItems", () => {
  it("keeps open items and ranks urgent first", () => {
    const items = buildOccurrenceAttentionItems(
      [
        occurrence({ id: "1", status: "Open", priority: "LOW", title: "Ruído" }),
        occurrence({
          id: "2",
          status: "Closed",
          priority: "URGENT",
          title: "Fechada",
        }),
        occurrence({
          id: "3",
          status: "InProgress",
          priority: "URGENT",
          title: "Elevador",
        }),
      ],
      [{ id: "c1", name: "Sol" }],
    );

    expect(items.map((row) => row.id)).toEqual(["3", "1"]);
    expect(items[0]?.urgency).toBe("overdue");
  });
});
