import { describe, expect, it } from "vitest";
import type { Intervention } from "@/types";
import { buildWorksAttentionItems } from "./views";
import type { WorksProject } from "./types";

const condo = [{ id: "c1", name: "Edifício Sol" }];

function project(
  overrides: Partial<WorksProject> & Pick<WorksProject, "id" | "status">,
): WorksProject {
  return {
    number: "OB-2026-001",
    condominiumId: "c1",
    title: "Cobertura",
    description: "",
    category: "roof",
    location: "Telhado",
    quotes: [],
    awardedQuoteId: null,
    assemblyId: null,
    agendaItemId: null,
    resolutionId: null,
    resolutionPassed: null,
    extraordinaryQuotaId: null,
    vendorId: null,
    notes: "",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("buildWorksAttentionItems", () => {
  const now = new Date("2026-03-06T12:00:00");

  it("flags quotes expiring within 60 days", () => {
    const items = buildWorksAttentionItems(
      [
        project({
          id: "p1",
          status: "quoting",
          quotes: [
            {
              id: "q1",
              vendorId: "v1",
              amount: 1000,
              description: "",
              receivedAt: "2026-02-01",
              validUntil: "2026-03-20",
              document: null,
            },
            {
              id: "q2",
              vendorId: "v2",
              amount: 1100,
              description: "",
              receivedAt: "2026-02-01",
              validUntil: "2026-06-01",
              document: null,
            },
          ],
        }),
      ],
      [],
      condo,
      now,
    );

    expect(items.map((row) => row.id)).toEqual(["quote_expiring:q1"]);
    expect(items[0]?.urgency).toBe("due-soon");
  });

  it("flags pending vote and stalled approved quota", () => {
    const items = buildWorksAttentionItems(
      [
        project({
          id: "p2",
          status: "pending_vote",
          assemblyId: "a1",
          updatedAt: "2026-02-01T00:00:00.000Z",
        }),
        project({
          id: "p3",
          status: "approved",
          resolutionPassed: true,
          updatedAt: "2026-01-01T00:00:00.000Z",
        }),
      ],
      [],
      condo,
      now,
    );

    expect(items.some((row) => row.kind === "pending_vote")).toBe(true);
    expect(items.some((row) => row.kind === "approved_no_quota")).toBe(true);
  });

  it("flags in-progress stall from last intervention date", () => {
    const logs: Intervention[] = [
      {
        id: "i1",
        condominiumId: "c1",
        projectId: "p4",
        vendorId: "v1",
        date: "2026-01-15",
        description: "Arranque",
        cost: 200,
        company: "X",
        photos: [],
      },
    ];
    const items = buildWorksAttentionItems(
      [
        project({
          id: "p4",
          status: "in_progress",
          vendorId: "v1",
          extraordinaryQuotaId: "e1",
          resolutionPassed: true,
        }),
      ],
      logs,
      condo,
      now,
    );

    expect(items.map((row) => row.kind)).toContain("in_progress_stall");
  });
});
