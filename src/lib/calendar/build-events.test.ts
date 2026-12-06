import { describe, expect, it } from "vitest";
import type { Portfolio } from "@/lib/portfolio/types";
import {
  buildPortfolioCalendarEvents,
  filterCalendarEvents,
  groupCalendarEventsByDate,
} from "./build-events";

const portfolio = {
  organization: null,
  condominiums: [{ id: "c1", name: "Edifício Sol", totalPermillage: 1000 }],
  units: [
    {
      id: "u1",
      condominiumId: "c1",
      label: "A",
      floor: "1",
      permillage: 500,
      type: "apartment",
      areaSqm: 80,
      occupancies: [{ ownerId: "o1", role: "owner" }],
    },
  ],
  owners: [
    {
      id: "o1",
      fullName: "Ana",
      taxId: "1",
      contacts: { phone: "", email: "a@example.com", mailingAddress: null },
      monthlyQuota: 50,
      documents: [],
      entryDate: "2020-01-01",
      exitDate: null,
    },
  ],
  onboardingStep: "complete",
} as unknown as Portfolio;

describe("buildPortfolioCalendarEvents", () => {
  it("includes insurance and assembly events in the month window", () => {
    const events = buildPortfolioCalendarEvents({
      portfolio,
      policies: [
        {
          id: "p1",
          condominiumId: "c1",
          insurer: "Fidelidade",
          number: "AP-1",
          coverages: ["fire"],
          insuredCapital: 1_000_000,
          annualPremium: 100,
          renewalDate: "2026-06-15",
          file: null,
        },
      ],
      certificates: [],
      assemblies: [
        {
          id: "a1",
          condominiumId: "c1",
          type: "ordinary",
          title: "Assembleia ordinária",
          scheduledDate: "2026-06-20",
          scheduledTime: "18:30",
          location: "Hall",
          status: "draft",
          call: 1,
          agenda: [],
          summons: null,
          attendance: [],
          votes: [],
          minutes: { text: "", file: null, recordedAt: null },
          resolutions: [],
        },
      ],
      quotas: [
        {
          id: "q1",
          ownerId: "o1",
          monthYear: "2026-06",
          amount: 50,
          status: "pending",
          paymentDate: null,
        },
      ],
      extraordinaryQuotas: [],
      contracts: [],
      mandates: [],
      worksProjects: [],
      from: "2026-06-01",
      to: "2026-06-30",
      today: "2026-06-01",
    });

    const kinds = events.map((row) => row.kind);
    expect(kinds).toContain("insurance-renewal");
    expect(kinds).toContain("assembly");
    expect(kinds).toContain("assembly-notice");
    expect(kinds).toContain("quota-due");

    expect(
      events.find((row) => row.kind === "insurance-renewal")?.href,
    ).toBe("/compliance?tab=attention");

    const notice = events.find((row) => row.kind === "assembly-notice");
    expect(notice?.date).toBe("2026-06-10");

    const byDomain = filterCalendarEvents(events, "assemblies");
    expect(byDomain.every((row) => row.source === "assemblies")).toBe(true);

    const groups = groupCalendarEventsByDate(events);
    expect(groups[0]?.date <= groups[groups.length - 1]!.date).toBe(true);
  });
});
