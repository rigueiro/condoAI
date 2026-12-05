import { describe, expect, it } from "vitest";
import {
  assemblyCloseChecklist,
  closeChecklistBlocking,
} from "./close-checklist";
import type { Assembly } from "./types";

function baseAssembly(partial: Partial<Assembly> = {}): Assembly {
  return {
    id: "a1",
    condominiumId: "c1",
    type: "ordinary",
    title: "Assembleia",
    scheduledDate: "2026-06-20",
    scheduledTime: "18:30",
    location: "Hall",
    status: "in_session",
    call: 1,
    agenda: [],
    summons: {
      sentDate: "2026-06-01",
      method: "email",
      title: "Convocatória",
      content: "Ordem",
      proof: null,
      delivery: {
        emailed: 1,
        skipped: 0,
        lastAt: "2026-06-01T10:00:00.000Z",
        recipients: [
          {
            ownerId: "o1",
            name: "Ana",
            email: "ana@example.com",
            status: "sent",
            at: "2026-06-01T10:00:00.000Z",
            messageId: "m1",
          },
        ],
      },
      signedByOwnerId: null,
      signedByOffice: "administrador",
    },
    attendance: [
      { ownerId: "o1", status: "present", representedByOwnerId: null },
    ],
    votes: [],
    minutes: { text: "Notas", file: null, recordedAt: null },
    resolutions: [],
    ...partial,
  };
}

const roll = [{ ownerId: "o1", permillage: 600, unitLabels: ["A"] }];

describe("assemblyCloseChecklist", () => {
  it("marks signed minutes missing until file or acknowledgement", () => {
    const items = assemblyCloseChecklist(baseAssembly(), roll, 1000);
    expect(items.find((row) => row.id === "notice")?.ok).toBe(true);
    expect(items.find((row) => row.id === "delivery")?.ok).toBe(true);
    expect(items.find((row) => row.id === "quorum")?.ok).toBe(true);
    expect(items.find((row) => row.id === "attendance")?.ok).toBe(true);
    expect(items.find((row) => row.id === "signedMinutes")?.ok).toBe(false);
    expect(closeChecklistBlocking(items, false)).toBe(true);
    expect(closeChecklistBlocking(items, true)).toBe(false);
  });

  it("fails delivery when emailed recipients were skipped", () => {
    const assembly = baseAssembly({
      summons: {
        ...baseAssembly().summons!,
        delivery: {
          emailed: 0,
          skipped: 1,
          lastAt: null,
          recipients: [
            {
              ownerId: "o1",
              name: "Ana",
              email: "ana@example.com",
              status: "skipped",
              at: null,
              messageId: null,
            },
          ],
        },
      },
    });
    const items = assemblyCloseChecklist(assembly, roll, 1000);
    expect(items.find((row) => row.id === "delivery")?.ok).toBe(false);
  });
});
