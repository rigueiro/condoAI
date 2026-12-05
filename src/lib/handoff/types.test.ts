import { describe, expect, it } from "vitest";
import {
  addMonthsIso,
  clampTransitionMonths,
  DEFAULT_TRANSITION_MONTHS,
} from "./types";

describe("handoff helpers", () => {
  it("clamps transition months", () => {
    expect(clampTransitionMonths(undefined)).toBe(DEFAULT_TRANSITION_MONTHS);
    expect(clampTransitionMonths(0)).toBe(1);
    expect(clampTransitionMonths(99)).toBe(12);
    expect(clampTransitionMonths(4)).toBe(4);
  });

  it("adds months in UTC", () => {
    expect(addMonthsIso("2026-01-15T12:00:00.000Z", 3)).toBe(
      "2026-04-15T12:00:00.000Z",
    );
  });
});
