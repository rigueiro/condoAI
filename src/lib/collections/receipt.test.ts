import { describe, expect, it } from "vitest";
import { EMPTY_COLLECTIONS, type CollectionsState } from "./types";
import { normalizeLedger } from "./ledger";
import {
  fifoAllocations,
  issueReceipt,
  normalizeReceipt,
  quotaPaidAmount,
  quotaRemaining,
  voidReceipt,
} from "./receipt";

function baseState(overrides: Partial<CollectionsState> = {}): CollectionsState {
  return {
    ...EMPTY_COLLECTIONS,
    quotas: [
      {
        id: "q1",
        ownerId: "owner-1",
        monthYear: "2026-01",
        amount: 100,
        status: "overdue",
        paymentDate: null,
        paidAmount: 0,
      },
      {
        id: "q2",
        ownerId: "owner-1",
        monthYear: "2026-02",
        amount: 100,
        status: "pending",
        paymentDate: null,
        paidAmount: 0,
      },
    ],
    ...overrides,
  };
}

describe("normalizeReceipt", () => {
  it("synthesizes a quota allocation from legacy quotaId", () => {
    const receipt = normalizeReceipt({
      id: "r1",
      ownerId: "owner-1",
      date: "2026-03-01",
      amount: 50,
      number: "RCP-2026-0001",
      quotaId: "q1",
      paymentMethod: "Cash",
      notes: null,
      year: 2026,
      sequence: 1,
      condominiumId: "c1",
    });

    expect(receipt.kind).toBe("receipt");
    expect(receipt.status).toBe("issued");
    expect(receipt.allocations).toHaveLength(1);
    expect(receipt.allocations[0]?.target).toBe("quota");
    expect(receipt.allocations[0]?.quotaId).toBe("q1");
    expect(receipt.allocations[0]?.amount).toBe(50);
  });

  it("synthesizes unapplied when no legacy target", () => {
    const receipt = normalizeReceipt({
      id: "r2",
      ownerId: "owner-1",
      date: "2026-03-01",
      amount: 20,
      number: "RCP-2026-0002",
      paymentMethod: "Cash",
      notes: null,
      year: 2026,
      sequence: 2,
      condominiumId: "c1",
      quotaId: null,
    });
    expect(receipt.allocations[0]?.target).toBe("unapplied");
  });
});

describe("issueReceipt + paidAmount", () => {
  it("applies a partial payment and marks quota partial", () => {
    const state = baseState();
    const { state: next, receipt } = issueReceipt(state, {
      ownerId: "owner-1",
      condominiumId: "c1",
      date: "2026-03-05",
      amount: 40,
      paymentMethod: "Bank Transfer",
      allocations: [{ target: "quota", quotaId: "q1", amount: 40 }],
    });

    expect(receipt.number).toMatch(/^RCP-2026-/);
    expect(receipt.allocations).toHaveLength(1);
    const q1 = next.quotas.find((q) => q.id === "q1")!;
    expect(quotaPaidAmount(q1)).toBe(40);
    expect(quotaRemaining(q1)).toBe(60);
    expect(q1.status).toBe("partial");
  });

  it("splits one payment across multiple quotas (FIFO)", () => {
    const state = baseState();
    const allocations = fifoAllocations(state, "owner-1", 150);
    expect(allocations).toEqual([
      expect.objectContaining({ quotaId: "q1", amount: 100 }),
      expect.objectContaining({ quotaId: "q2", amount: 50 }),
    ]);

    const { state: next, receipt } = issueReceipt(state, {
      ownerId: "owner-1",
      condominiumId: "c1",
      date: "2026-03-05",
      amount: 150,
      paymentMethod: "Bank Transfer",
      allocations,
    });

    expect(receipt.allocations).toHaveLength(2);
    expect(next.quotas.find((q) => q.id === "q1")?.status).toBe("paid");
    expect(next.quotas.find((q) => q.id === "q2")?.status).toBe("partial");
    expect(quotaPaidAmount(next.quotas.find((q) => q.id === "q2")!)).toBe(50);
  });
});

describe("voidReceipt", () => {
  it("issues an RCN credit note and restores quota remaining", () => {
    const issued = issueReceipt(baseState(), {
      ownerId: "owner-1",
      condominiumId: "c1",
      date: "2026-03-05",
      amount: 100,
      paymentMethod: "Bank Transfer",
      allocations: [{ target: "quota", quotaId: "q1", amount: 100 }],
    });
    expect(issued.state.quotas.find((q) => q.id === "q1")?.status).toBe("paid");

    const voided = voidReceipt(issued.state, { receiptId: issued.receipt.id });
    expect(voided.receipt.kind).toBe("credit_note");
    expect(voided.receipt.number).toMatch(/^RCN-2026-/);
    expect(voided.receipt.reversesReceiptId).toBe(issued.receipt.id);

    const original = voided.state.receipts.find((r) => r.id === issued.receipt.id);
    expect(original?.status).toBe("voided");

    const q1 = voided.state.quotas.find((q) => q.id === "q1")!;
    expect(quotaPaidAmount(q1)).toBe(0);
    expect(q1.status === "pending" || q1.status === "overdue").toBe(true);
  });

  it("supports a partial void", () => {
    const issued = issueReceipt(baseState(), {
      ownerId: "owner-1",
      condominiumId: "c1",
      date: "2026-03-05",
      amount: 100,
      paymentMethod: "Bank Transfer",
      allocations: [{ target: "quota", quotaId: "q1", amount: 100 }],
    });
    const voided = voidReceipt(issued.state, {
      receiptId: issued.receipt.id,
      amount: 30,
    });
    expect(voided.receipt.amount).toBe(30);
    const original = voided.state.receipts.find((r) => r.id === issued.receipt.id);
    expect(original?.status).toBe("partially_voided");
    expect(quotaPaidAmount(voided.state.quotas.find((q) => q.id === "q1")!)).toBe(
      70,
    );
  });
});

describe("normalizeLedger migration", () => {
  it("backfills allocations and paidAmount from legacy paid quotas", () => {
    const state = normalizeLedger({
      ...EMPTY_COLLECTIONS,
      quotas: [
        {
          id: "legacy",
          ownerId: "owner-1",
          monthYear: "2026-01",
          amount: 80,
          status: "paid",
          paymentDate: "2026-01-10",
        },
      ],
      receipts: [],
    });
    expect(state.receipts).toHaveLength(1);
    expect(state.receipts[0]?.allocations[0]?.quotaId).toBe("legacy");
    expect(quotaPaidAmount(state.quotas[0]!)).toBe(80);
    expect(state.quotas[0]?.status).toBe("paid");
  });
});
