import { describe, expect, it } from "vitest";
import {
  defaultQuotaYear,
  quotaYearProgress,
  quotaYears,
  type OwnerQuota,
} from "./quota-progress";

const NOW = new Date(2026, 10, 30); // 30 Nov 2026

const q = (
  monthYear: string,
  status: OwnerQuota["status"],
  amount = 50,
): OwnerQuota => ({ monthYear, status, amount });

describe("quotaYearProgress", () => {
  it("counts paid and left quotas with their amounts", () => {
    const progress = quotaYearProgress(
      [
        q("2026-09", "paid"),
        q("2026-10", "paid"),
        q("2026-11", "overdue"),
        q("2026-12", "pending"),
      ],
      2026,
      NOW,
    );
    expect(progress).toMatchObject({
      total: 4,
      paid: 2,
      left: 2,
      overdue: 1,
      paidAmount: 100,
      leftAmount: 100,
    });
  });

  it("returns twelve months and marks each state", () => {
    const { months } = quotaYearProgress(
      [
        q("2026-09", "paid"),
        q("2026-10", "overdue"),
        q("2026-11", "pending"),
        q("2026-12", "pending"),
      ],
      2026,
      NOW,
    );
    expect(months).toHaveLength(12);
    expect(months[0].state).toBe("none");
    expect(months[8].state).toBe("paid");
    expect(months[9].state).toBe("overdue");
    expect(months[10].state).toBe("due"); // current month, still open
    expect(months[11].state).toBe("upcoming");
  });

  it("ignores other years", () => {
    const progress = quotaYearProgress(
      [q("2025-12", "paid"), q("2026-01", "paid")],
      2026,
      NOW,
    );
    expect(progress.total).toBe(1);
  });

  it("handles a year with no quotas", () => {
    const progress = quotaYearProgress([], 2026, NOW);
    expect(progress.total).toBe(0);
    expect(progress.months.every((m) => m.state === "none")).toBe(true);
  });
});

describe("quotaYears / defaultQuotaYear", () => {
  const quotas = [q("2025-11", "paid"), q("2026-01", "paid")];

  it("lists years oldest first", () => {
    expect(quotaYears(quotas)).toEqual([2025, 2026]);
  });

  it("prefers the current year, else the latest", () => {
    expect(defaultQuotaYear(quotas, NOW)).toBe(2026);
    expect(defaultQuotaYear([q("2025-11", "paid")], NOW)).toBe(2025);
    expect(defaultQuotaYear([], NOW)).toBeNull();
  });
});
