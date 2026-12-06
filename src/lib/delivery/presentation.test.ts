import { describe, expect, it } from "vitest";
import { messageMatchesSearch, relatedHrefForMessage } from "./presentation";

describe("relatedHrefForMessage", () => {
  it("links assembly summons to the assembly detail", () => {
    expect(
      relatedHrefForMessage({
        kind: "assembly-summons",
        relatedIds: ["asm-1", "owner-1"],
      }),
    ).toBe("/assemblies/asm-1");
  });

  it("falls back digests to attention pages", () => {
    expect(
      relatedHrefForMessage({ kind: "compliance-digest", relatedIds: [] }),
    ).toBe("/compliance?tab=attention");
    expect(
      relatedHrefForMessage({ kind: "collections-digest", relatedIds: [] }),
    ).toBe("/payment-tracking?focus=overdue");
  });

  it("links request status updates to the expanded request row", () => {
    expect(
      relatedHrefForMessage({
        kind: "request-status-update",
        relatedIds: ["req-1", "condo-1"],
      }),
    ).toBe("/requests?tab=inbox&expand=req-1");
  });

  it("links occurrence status updates to the detail page", () => {
    expect(
      relatedHrefForMessage({
        kind: "occurrence-status-update",
        relatedIds: ["occ-1", "condo-1"],
      }),
    ).toBe("/occurrences/occ-1");
  });

  it("links occurrence comments to the detail page", () => {
    expect(
      relatedHrefForMessage({
        kind: "occurrence-comment",
        relatedIds: ["occ-1", "condo-1"],
      }),
    ).toBe("/occurrences/occ-1");
  });
});

describe("messageMatchesSearch", () => {
  it("matches recipient and subject", () => {
    const message = {
      id: "1",
      channel: "email" as const,
      to: "ana@example.com",
      subject: "Quota reminder",
      body: "Please pay",
      kind: "payment-reminder" as const,
      relatedIds: [],
      createdAt: "2026-01-01T00:00:00.000Z",
      status: "sent" as const,
    };
    expect(messageMatchesSearch(message, "ana@")).toBe(true);
    expect(messageMatchesSearch(message, "quota")).toBe(true);
    expect(messageMatchesSearch(message, "zzz")).toBe(false);
  });
});
