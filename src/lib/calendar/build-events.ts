import { LEGAL_NOTICE_DAYS, type Assembly } from "@/lib/assemblies/types";
import {
  addCalendarDays,
  signedDaysBetween,
  todayKey,
} from "@/lib/collections/dates";
import { quotaDueDate } from "@/lib/collections/ledger-format";
import { isQuotaOpen } from "@/lib/collections/receipt";
import type { ExtraordinaryQuota } from "@/lib/finance/types";
import { mandateStatus } from "@/lib/board/rules";
import type { BoardMandate } from "@/lib/board/types";
import type { WorksProject } from "@/lib/works/types";
import type { Portfolio } from "@/lib/portfolio/types";
import { indexOccupanciesByOwnerId } from "@/lib/portfolio/occupancy";
import type {
  Certificate,
  InsurancePolicy,
  MaintenanceContract,
  QuotaPayment,
} from "@/types";
import type {
  CalendarDomainFilter,
  CalendarUrgency,
  PortfolioCalendarEvent,
} from "./types";

const DUE_SOON_DAYS = 60;

function boardHref(condominiumId: string): string {
  return `/properties-management/${condominiumId}?tab=board`;
}

export type BuildCalendarEventsInput = {
  portfolio: Portfolio;
  policies: InsurancePolicy[];
  certificates: Certificate[];
  assemblies: Assembly[];
  quotas: QuotaPayment[];
  extraordinaryQuotas: ExtraordinaryQuota[];
  contracts: MaintenanceContract[];
  mandates: BoardMandate[];
  worksProjects: WorksProject[];
  from: string;
  to: string;
  today?: string;
  condominiumId?: string | null;
};

function urgencyFor(daysUntil: number): CalendarUrgency {
  if (daysUntil < 0) return "overdue";
  if (daysUntil <= DUE_SOON_DAYS) return "due-soon";
  return "scheduled";
}

function inWindow(date: string, from: string, to: string): boolean {
  return date >= from && date <= to;
}

function pushEvent(
  events: PortfolioCalendarEvent[],
  event: PortfolioCalendarEvent,
  from: string,
  to: string,
  today: string,
) {
  const show =
    inWindow(event.date, from, to) ||
    (event.urgency === "overdue" &&
      event.date < from &&
      from <= today &&
      today <= to);
  if (!show) return;
  events.push(event);
}

export function buildPortfolioCalendarEvents(
  input: BuildCalendarEventsInput,
): PortfolioCalendarEvent[] {
  const today = input.today ?? todayKey();
  const { from, to, portfolio } = input;
  const nameById = new Map(
    portfolio.condominiums.map((condo) => [condo.id, condo.name]),
  );
  const linksByOwner = indexOccupanciesByOwnerId(portfolio.units);
  const condoForOwner = (ownerId: string): string | null => {
    const links = linksByOwner.get(ownerId) ?? [];
    return links[0]?.unit.condominiumId ?? null;
  };
  const matchesCondo = (id: string) =>
    !input.condominiumId || id === input.condominiumId;

  const events: PortfolioCalendarEvent[] = [];

  for (const policy of input.policies) {
    if (!matchesCondo(policy.condominiumId)) continue;
    const date = String(policy.renewalDate).slice(0, 10);
    const daysUntil = signedDaysBetween(today, date);
    pushEvent(
      events,
      {
        id: `insurance:${policy.id}:${date}`,
        kind: "insurance-renewal",
        date,
        time: null,
        condominiumId: policy.condominiumId,
        condominiumName:
          nameById.get(policy.condominiumId) ?? policy.condominiumId,
        title: policy.insurer,
        subtitle: policy.number,
        href: "/compliance?tab=attention",
        urgency: urgencyFor(daysUntil),
        daysUntil,
        source: "compliance",
        sourceId: policy.id,
      },
      from,
      to,
      today,
    );
  }

  for (const cert of input.certificates) {
    if (!matchesCondo(cert.condominiumId)) continue;
    const date = String(cert.validity).slice(0, 10);
    const daysUntil = signedDaysBetween(today, date);
    pushEvent(
      events,
      {
        id: `certificate:${cert.id}:${date}`,
        kind: "certificate-validity",
        date,
        time: null,
        condominiumId: cert.condominiumId,
        condominiumName: nameById.get(cert.condominiumId) ?? cert.condominiumId,
        title: cert.type,
        subtitle: null,
        href: "/compliance?tab=attention",
        urgency: urgencyFor(daysUntil),
        daysUntil,
        source: "compliance",
        sourceId: cert.id,
      },
      from,
      to,
      today,
    );
  }

  for (const assembly of input.assemblies) {
    if (!matchesCondo(assembly.condominiumId)) continue;
    if (assembly.status === "closed") continue;
    const date = assembly.scheduledDate.slice(0, 10);
    const daysUntil = signedDaysBetween(today, date);
    pushEvent(
      events,
      {
        id: `assembly:${assembly.id}:${date}`,
        kind: "assembly",
        date,
        time: assembly.scheduledTime || null,
        condominiumId: assembly.condominiumId,
        condominiumName:
          nameById.get(assembly.condominiumId) ?? assembly.condominiumId,
        title: assembly.title,
        subtitle: assembly.type,
        href: `/assemblies/${assembly.id}`,
        urgency: urgencyFor(daysUntil),
        daysUntil,
        source: "assemblies",
        sourceId: assembly.id,
      },
      from,
      to,
      today,
    );

    if (assembly.status === "draft" || !assembly.summons) {
      const noticeDate = addCalendarDays(date, -LEGAL_NOTICE_DAYS);
      const noticeDays = signedDaysBetween(today, noticeDate);
      pushEvent(
        events,
        {
          id: `assembly-notice:${assembly.id}:${noticeDate}`,
          kind: "assembly-notice",
          date: noticeDate,
          time: null,
          condominiumId: assembly.condominiumId,
          condominiumName:
            nameById.get(assembly.condominiumId) ?? assembly.condominiumId,
          title: assembly.title,
          subtitle: null,
          href: `/assemblies/${assembly.id}`,
          urgency: urgencyFor(noticeDays),
          daysUntil: noticeDays,
          source: "assemblies",
          sourceId: assembly.id,
        },
        from,
        to,
        today,
      );
    }
  }

  const openByCondoMonth = new Map<
    string,
    { condominiumId: string; monthYear: string; count: number }
  >();
  for (const quota of input.quotas) {
    if (!isQuotaOpen(quota)) continue;
    const monthYear = quota.monthYear;
    if (!monthYear) continue;
    const condominiumId = condoForOwner(quota.ownerId);
    if (!condominiumId || !matchesCondo(condominiumId)) continue;
    const key = `${condominiumId}:${monthYear}`;
    const existing = openByCondoMonth.get(key);
    if (existing) existing.count += 1;
    else {
      openByCondoMonth.set(key, {
        condominiumId,
        monthYear,
        count: 1,
      });
    }
  }
  for (const row of openByCondoMonth.values()) {
    const date = quotaDueDate(row.monthYear);
    const daysUntil = signedDaysBetween(today, date);
    pushEvent(
      events,
      {
        id: `quota:${row.condominiumId}:${row.monthYear}`,
        kind: "quota-due",
        date,
        time: null,
        condominiumId: row.condominiumId,
        condominiumName:
          nameById.get(row.condominiumId) ?? row.condominiumId,
        title: row.monthYear,
        subtitle: String(row.count),
        href: "/payment-tracking",
        urgency: urgencyFor(daysUntil),
        daysUntil,
        source: "collections",
        sourceId: `${row.condominiumId}:${row.monthYear}`,
      },
      from,
      to,
      today,
    );
  }

  for (const extra of input.extraordinaryQuotas) {
    if (!matchesCondo(extra.condominiumId)) continue;
    const date = String(extra.dueDate).slice(0, 10);
    const daysUntil = signedDaysBetween(today, date);
    pushEvent(
      events,
      {
        id: `extraordinary:${extra.id}:${date}`,
        kind: "extraordinary-due",
        date,
        time: null,
        condominiumId: extra.condominiumId,
        condominiumName:
          nameById.get(extra.condominiumId) ?? extra.condominiumId,
        title: extra.description || extra.id,
        subtitle: null,
        href: "/finance",
        urgency: urgencyFor(daysUntil),
        daysUntil,
        source: "finance",
        sourceId: extra.id,
      },
      from,
      to,
      today,
    );
  }

  for (const contract of input.contracts) {
    if (!matchesCondo(contract.condominiumId)) continue;
    if (!contract.endDate) continue;
    const date = String(contract.endDate).slice(0, 10);
    const daysUntil = signedDaysBetween(today, date);
    pushEvent(
      events,
      {
        id: `contract:${contract.id}:${date}`,
        kind: "contract-end",
        date,
        time: null,
        condominiumId: contract.condominiumId,
        condominiumName:
          nameById.get(contract.condominiumId) ?? contract.condominiumId,
        title: contract.service,
        subtitle: null,
        href: "/operations?tab=attention",
        urgency: urgencyFor(daysUntil),
        daysUntil,
        source: "operations",
        sourceId: contract.id,
      },
      from,
      to,
      today,
    );
  }

  for (const mandate of input.mandates) {
    if (!matchesCondo(mandate.condominiumId)) continue;
    const status = mandateStatus(mandate, today);
    if (status === "upcoming") {
      const date = mandate.startsOn.slice(0, 10);
      const daysUntil = signedDaysBetween(today, date);
      pushEvent(
        events,
        {
          id: `mandate-start:${mandate.id}:${date}`,
          kind: "mandate-start",
          date,
          time: null,
          condominiumId: mandate.condominiumId,
          condominiumName:
            nameById.get(mandate.condominiumId) ?? mandate.condominiumId,
          title: mandate.number,
          subtitle: null,
          href: boardHref(mandate.condominiumId),
          urgency: urgencyFor(daysUntil),
          daysUntil,
          source: "board",
          sourceId: mandate.id,
        },
        from,
        to,
        today,
      );
    }
    if (status === "active" || status === "expired") {
      const date = mandate.endsOn.slice(0, 10);
      const daysUntil = signedDaysBetween(today, date);
      pushEvent(
        events,
        {
          id: `mandate-end:${mandate.id}:${date}`,
          kind: "mandate-end",
          date,
          time: null,
          condominiumId: mandate.condominiumId,
          condominiumName:
            nameById.get(mandate.condominiumId) ?? mandate.condominiumId,
          title: mandate.number,
          subtitle: null,
          href: boardHref(mandate.condominiumId),
          urgency: urgencyFor(daysUntil),
          daysUntil,
          source: "board",
          sourceId: mandate.id,
        },
        from,
        to,
        today,
      );
    }
  }

  for (const project of input.worksProjects) {
    if (!matchesCondo(project.condominiumId)) continue;
    for (const quote of project.quotes) {
      if (!quote.validUntil) continue;
      const date = quote.validUntil.slice(0, 10);
      const daysUntil = signedDaysBetween(today, date);
      pushEvent(
        events,
        {
          id: `works-quote:${quote.id}:${date}`,
          kind: "works-quote",
          date,
          time: null,
          condominiumId: project.condominiumId,
          condominiumName:
            nameById.get(project.condominiumId) ?? project.condominiumId,
          title: project.title,
          subtitle: project.number,
          href: `/works/${project.id}`,
          urgency: urgencyFor(daysUntil),
          daysUntil,
          source: "works",
          sourceId: quote.id,
        },
        from,
        to,
        today,
      );
    }
  }

  return events.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.urgency !== b.urgency) {
      const rank = { overdue: 0, "due-soon": 1, scheduled: 2 } as const;
      return rank[a.urgency] - rank[b.urgency];
    }
    return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
  });
}

export function filterCalendarEvents(
  events: PortfolioCalendarEvent[],
  domain: CalendarDomainFilter,
): PortfolioCalendarEvent[] {
  if (domain === "all") return events;
  return events.filter((event) => event.source === domain);
}

export function groupCalendarEventsByDate(
  events: PortfolioCalendarEvent[],
): { date: string; events: PortfolioCalendarEvent[] }[] {
  const groups = new Map<string, PortfolioCalendarEvent[]>();
  for (const event of events) {
    const bucket = groups.get(event.date);
    if (bucket) bucket.push(event);
    else groups.set(event.date, [event]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, rows]) => ({ date, events: rows }));
}
