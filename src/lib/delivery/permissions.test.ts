import { describe, expect, it } from "vitest";
import { writeActionForDeliveryKind } from "./permissions";

describe("writeActionForDeliveryKind", () => {
  it("maps each kind to the domain write action", () => {
    expect(writeActionForDeliveryKind("owner-mailing")).toBe(
      "writeAnnouncements",
    );
    expect(writeActionForDeliveryKind("assembly-summons")).toBe(
      "writeAssemblies",
    );
    expect(writeActionForDeliveryKind("compliance-digest")).toBe(
      "writeCompliance",
    );
    expect(writeActionForDeliveryKind("payment-reminder")).toBe(
      "writeCollections",
    );
    expect(writeActionForDeliveryKind("payment-escalation")).toBe(
      "writeCollections",
    );
    expect(writeActionForDeliveryKind("collections-digest")).toBe(
      "writeCollections",
    );
    expect(writeActionForDeliveryKind("request-status-update")).toBe(
      "writeRequests",
    );
    expect(writeActionForDeliveryKind("occurrence-status-update")).toBe(
      "writeOccurrences",
    );
    expect(writeActionForDeliveryKind("occurrence-comment")).toBe(
      "writeOccurrences",
    );
  });
});
