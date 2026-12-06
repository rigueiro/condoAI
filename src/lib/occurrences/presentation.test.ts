import { describe, expect, it } from "vitest";
import { shouldNotifyOccurrenceStatusChange } from "./presentation";

describe("shouldNotifyOccurrenceStatusChange", () => {
  it("notifies when status moves into a resident-facing state", () => {
    expect(shouldNotifyOccurrenceStatusChange("Open", "Acknowledged")).toBe(
      true,
    );
    expect(shouldNotifyOccurrenceStatusChange("InProgress", "Resolved")).toBe(
      true,
    );
    expect(shouldNotifyOccurrenceStatusChange("Resolved", "Closed")).toBe(true);
    expect(shouldNotifyOccurrenceStatusChange("Open", "Open")).toBe(false);
    expect(shouldNotifyOccurrenceStatusChange("Open", "OnHold")).toBe(false);
  });
});
