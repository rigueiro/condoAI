import { describe, expect, it } from "vitest";
import {
  contactsForToday,
  mergeContactAttemptLists,
} from "./reminders";
import { normalizeLedger } from "./ledger";
import { EMPTY_COLLECTIONS } from "./types";

describe("durable chase helpers", () => {
  it("filters contact attempts to today", () => {
    const today = "2026-03-05";
    const filtered = contactsForToday(
      [
        {
          quotaId: "q1",
          channel: "email",
          stage: "reminder",
          at: "2026-03-05T10:00:00.000Z",
        },
        {
          quotaId: "q2",
          channel: "sms",
          stage: "escalation",
          at: "2026-03-04T10:00:00.000Z",
        },
      ],
      today,
    );
    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.quotaId).toBe("q1");
  });

  it("merges same-day attempts and retains prior days", () => {
    const day = new Date();
    const older = new Date(day);
    older.setDate(older.getDate() - 3);
    const dayKey = day.toISOString().slice(0, 10);
    const olderKey = older.toISOString().slice(0, 10);
    const merged = mergeContactAttemptLists(
      [
        {
          quotaId: "q1",
          channel: "email",
          stage: "reminder",
          at: `${olderKey}T09:00:00.000Z`,
        },
        {
          quotaId: "q1",
          channel: "email",
          stage: "reminder",
          at: `${dayKey}T09:00:00.000Z`,
        },
      ],
      [
        {
          quotaId: "q1",
          channel: "sms",
          stage: "escalation",
          at: `${dayKey}T12:00:00.000Z`,
        },
      ],
    );
    expect(merged).toHaveLength(2);
    const today = merged.find((c) => c.at.startsWith(dayKey));
    expect(today?.stage).toBe("escalation");
    expect(today?.channel).toBe("sms");
  });

  it("normalizeLedger backfills chase fields on legacy snapshots", () => {
    const legacy = {
      quotas: [],
      details: {},
    } as unknown as typeof EMPTY_COLLECTIONS;
    const normalized = normalizeLedger(legacy);
    expect(normalized.contactAttempts).toEqual([]);
    expect(normalized.collectionsDigestDate).toBeNull();
    expect(normalized.batchIdempotency).toEqual({});
    expect(normalized.bankCsvColumnMap).toBeNull();
  });
});
