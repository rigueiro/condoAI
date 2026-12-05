import { describe, expect, it } from "vitest";
import {
  collectionRate,
  monthlyCollections,
  recentActivity,
} from "./dashboard-metrics";
import type { AccountReceipt, OverdueItem } from "./types";

const NOW = new Date(2026, 10, 30); // 30 Nov 2026

const quota = (
  id: string,
  monthYear: string,
  amount: number,
  status: "paid" | "pending" | "overdue",
) => ({ id, ownerId: "1", monthYear, amount, status, paymentDate: null });

const receipt = (id: string, date: string, amount: number): AccountReceipt => ({
  id,
  ownerId: "1",
  condominiumId: "1",
  kind: "receipt",
  status: "issued",
  date,
  amount,
  paymentMethod: "Bank Transfer",
  notes: null,
  year: Number(date.slice(0, 4)),
  sequence: 1,
  number: `RCP-${id}`,
  quotaId: null,
  allocations: [
    { id: `alloc-${id}`, target: "unapplied", amount },
  ],
});

describe("collectionRate", () => {
  it("is null when nothing is due yet", () => {
    expect(collectionRate([], NOW)).toBeNull();
    expect(collectionRate([quota("a", "2027-01", 100, "pending")], NOW)).toBeNull();
  });

  it("is the paid share of the value due so far", () => {
    const quotas = [
      quota("a", "2026-09", 100, "paid"),
      quota("b", "2026-10", 100, "paid"),
      quota("c", "2026-11", 200, "overdue"),
      // Not due yet: ignored.
      quota("d", "2026-12", 500, "pending"),
    ];
    expect(collectionRate(quotas, NOW)).toBeCloseTo(50);
  });
});

describe("monthlyCollections", () => {
  it("returns the requested number of consecutive months", () => {
    const rows = monthlyCollections([], [], NOW);
    expect(rows.map((r) => r.key)).toEqual([
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
    ]);
    expect(rows.every((r) => r.collected === 0 && r.target === 0)).toBe(true);
  });

  it("ends at the latest month with activity, not at today", () => {
    const rows = monthlyCollections(
      [quota("a", "2026-02", 100, "paid")],
      [receipt("1", "2026-02-10", 100)],
      NOW,
    );
    expect(rows[rows.length - 1].key).toBe("2026-02");
    expect(rows[rows.length - 1]).toMatchObject({ collected: 100, target: 100 });
    expect(rows[0].key).toBe("2025-09");
  });

  it("sums receipts and quotas per month and ignores future months", () => {
    const rows = monthlyCollections(
      [
        quota("a", "2026-10", 100, "paid"),
        quota("b", "2026-10", 50, "pending"),
        quota("c", "2027-03", 999, "pending"),
      ],
      [receipt("1", "2026-10-01", 40.5), receipt("2", "2026-10-20", 59.5)],
      NOW,
      3,
    );
    expect(rows).toEqual([
      { key: "2026-08", collected: 0, target: 0 },
      { key: "2026-09", collected: 0, target: 0 },
      { key: "2026-10", collected: 100, target: 150 },
    ]);
  });
});

describe("recentActivity", () => {
  const overdue: OverdueItem[] = [
    {
      id: "q6",
      ownerName: "Inês Costa",
      unit: "A-205",
      property: "Torre do Tejo",
      amount: 240,
      dueDate: "2025-12-08",
    },
  ];
  const lookup = (id: string) =>
    id === "1" ? { name: "Ana Martins", place: "A-101 · Jardins" } : undefined;

  it("merges payments and overdue items, newest first, and honours the limit", () => {
    const rows = recentActivity(
      [receipt("1", "2026-09-02", 234), receipt("2", "2025-12-15", 234)],
      overdue,
      lookup,
      2,
    );
    expect(rows.map((r) => r.id)).toEqual(["receipt-1", "receipt-2"]);
    expect(rows[0]).toMatchObject({
      type: "payment",
      ownerName: "Ana Martins",
      place: "A-101 · Jardins",
      amount: 234,
    });
  });

  it("describes overdue items from the item itself", () => {
    const [row] = recentActivity([], overdue, lookup);
    expect(row).toMatchObject({
      type: "overdue",
      ownerName: "Inês Costa",
      place: "A-205 · Torre do Tejo",
      date: "2025-12-08",
    });
  });
});
