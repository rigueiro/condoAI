import { describe, expect, it } from "vitest";
import type { ResidentRequest } from "./types";
import { buildRequestAttentionItems } from "./views";

function request(
  overrides: Partial<ResidentRequest> & Pick<ResidentRequest, "id" | "status">,
): ResidentRequest {
  return {
    condominiumId: "c1",
    ownerId: null,
    requesterEmail: "a@example.com",
    requesterName: "Ana",
    unit: "A",
    type: "general",
    subject: "Pedido",
    notes: "",
    facility: null,
    requestedDate: null,
    endDate: null,
    timeSlot: null,
    responseNote: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("buildRequestAttentionItems", () => {
  it("keeps open requests and prioritizes pending", () => {
    const items = buildRequestAttentionItems(
      [
        request({ id: "r1", status: "in-review", subject: "Revisão" }),
        request({ id: "r2", status: "completed", subject: "Feito" }),
        request({ id: "r3", status: "pending", subject: "Novo" }),
      ],
      [{ id: "c1", name: "Sol" }],
    );

    expect(items.map((row) => row.id)).toEqual(["r3", "r1"]);
    expect(items[0]?.urgency).toBe("overdue");
    expect(items[0]?.href).toBe("/requests?tab=inbox&expand=r3");
  });
});
