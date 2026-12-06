import { describe, expect, it } from "vitest";
import {
  messageMatchesSearch,
  portalRelatedHrefForMessage,
  relatedHrefForMessage,
} from "./presentation";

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

describe("portalRelatedHrefForMessage", () => {
  it("links request status updates to the portal row", () => {
    expect(
      portalRelatedHrefForMessage({
        kind: "request-status-update",
        relatedIds: ["req-1", "condo-1"],
      }),
    ).toBe("/portal/requests?condo=condo-1&expand=req-1");
  });

  it("links occurrence status and comments to the portal row", () => {
    expect(
      portalRelatedHrefForMessage({
        kind: "occurrence-status-update",
        relatedIds: ["occ-1", "condo-1"],
      }),
    ).toBe("/portal/occurrences?condo=condo-1&expand=occ-1");
    expect(
      portalRelatedHrefForMessage({
        kind: "occurrence-comment",
        relatedIds: ["occ-1", "condo-1"],
      }),
    ).toBe("/portal/occurrences?condo=condo-1&expand=occ-1");
  });

  it("returns null without condominium id or for other kinds", () => {
    expect(
      portalRelatedHrefForMessage({
        kind: "request-status-update",
        relatedIds: ["req-1"],
      }),
    ).toBeNull();
    expect(
      portalRelatedHrefForMessage({
        kind: "payment-reminder",
        relatedIds: ["owner-1", "condo-1"],
      }),
    ).toBeNull();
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
