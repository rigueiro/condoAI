import type { Condominium, Intervention } from "@/types";
import { awardedQuote, canIssueQuota, isWorksOpen } from "./pipeline";
import type {
  WorksAttentionItem,
  WorksProject,
  WorksStatus,
} from "./types";

/** Align with calendar / operations contract attention window. */
export const WORKS_QUOTE_DUE_SOON_DAYS = 60;
/** Days without pipeline progress before a stall alert. */
export const WORKS_STALL_DAYS = 30;

function toDateOnly(value: Date | string): string {
  return String(value).slice(0, 10);
}

function daysUntil(dueDate: string, now: Date): number {
  const due = new Date(`${dueDate}T00:00:00`);
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((due.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}

function daysSince(pastDate: string, now: Date): number {
  return -daysUntil(pastDate, now);
}

const KIND_ORDER: Record<WorksAttentionItem["kind"], number> = {
  quote_expiring: 0,
  pending_vote: 1,
  approved_no_quota: 2,
  funded_stall: 3,
  in_progress_stall: 4,
};

export type WorksProjectRow = {
  project: WorksProject;
  condominiumName: string;
  vendorName: string | null;
  awardedAmount: number | null;
  interventionCount: number;
  loggedCost: number;
};

export function worksForCondominium(
  projects: WorksProject[],
  condominiumId: string,
): WorksProject[] {
  return projects.filter((project) => project.condominiumId === condominiumId);
}

export function interventionsForProject(
  interventions: Intervention[],
  projectId: string,
): Intervention[] {
  return interventions.filter((row) => row.projectId === projectId);
}

export function worksVendorIds(
  projects: WorksProject[],
  interventions: { vendorId?: string | null }[],
): (string | null | undefined)[] {
  const ids: (string | null | undefined)[] = [];
  for (const project of projects) {
    ids.push(project.vendorId);
    for (const quote of project.quotes) ids.push(quote.vendorId);
  }
  for (const row of interventions) ids.push(row.vendorId);
  return ids;
}

export function toWorksProjectRows(
  projects: WorksProject[],
  condominiums: Pick<Condominium, "id" | "name">[],
  vendorNames: Map<string, string>,
  interventions: Intervention[],
): WorksProjectRow[] {
  const condoById = new Map(condominiums.map((row) => [row.id, row.name]));
  return projects.map((project) => {
    const logs = interventionsForProject(interventions, project.id);
    return {
      project,
      condominiumName:
        condoById.get(project.condominiumId) ?? project.condominiumId,
      vendorName: project.vendorId
        ? (vendorNames.get(project.vendorId) ?? null)
        : null,
      awardedAmount: awardedQuote(project)?.amount ?? null,
      interventionCount: logs.length,
      loggedCost: logs.reduce((sum, row) => sum + (Number(row.cost) || 0), 0),
    };
  });
}

export function statusTone(status: WorksStatus): string {
  if (status === "completed") return "bg-success-50 text-success";
  if (status === "in_progress" || status === "funded") {
    return "bg-primary-50 text-primary";
  }
  if (status === "approved") return "bg-accent-50 text-accent-700";
  if (status === "rejected" || status === "cancelled") {
    return "bg-error-50 text-error";
  }
  if (status === "pending_vote") return "bg-warning-50 text-warning";
  return "bg-secondary-100 text-text-secondary";
}

export function worksMatchesSearch(row: WorksProjectRow, query: string): boolean {
  if (!query) return true;
  const { project, condominiumName, vendorName } = row;
  return `${project.number} ${project.title} ${project.location} ${condominiumName} ${vendorName ?? ""}`
    .toLowerCase()
    .includes(query);
}

/** Open obras that need manager attention (expiring quotes or stalled pipeline). */
export function buildWorksAttentionItems(
  projects: WorksProject[],
  interventions: Intervention[],
  condominiums: Pick<Condominium, "id" | "name">[],
  now = new Date(),
): WorksAttentionItem[] {
  const condoById = new Map(condominiums.map((row) => [row.id, row.name]));
  const items: WorksAttentionItem[] = [];

  for (const project of projects) {
    if (!isWorksOpen(project)) continue;
    const condoName =
      condoById.get(project.condominiumId) ?? project.condominiumId;
    const href = `/works/${project.id}`;
    const logs = interventionsForProject(interventions, project.id);

    for (const quote of project.quotes) {
      if (!quote.validUntil) continue;
      const endDate = toDateOnly(quote.validUntil);
      const days = daysUntil(endDate, now);
      if (days > WORKS_QUOTE_DUE_SOON_DAYS) continue;
      items.push({
        id: `quote_expiring:${quote.id}`,
        kind: "quote_expiring",
        projectId: project.id,
        quoteId: quote.id,
        condominiumId: project.condominiumId,
        condominiumName: condoName,
        projectNumber: project.number,
        title: project.title,
        referenceDate: endDate,
        daysUntil: days,
        urgency: days < 0 ? "overdue" : "due-soon",
        href,
      });
    }

    if (project.status === "pending_vote") {
      items.push({
        id: `pending_vote:${project.id}`,
        kind: "pending_vote",
        projectId: project.id,
        condominiumId: project.condominiumId,
        condominiumName: condoName,
        projectNumber: project.number,
        title: project.title,
        referenceDate: toDateOnly(project.updatedAt),
        daysUntil: -daysSince(toDateOnly(project.updatedAt), now),
        urgency: "due-soon",
        href,
      });
    }

    if (canIssueQuota(project)) {
      const since = daysSince(toDateOnly(project.updatedAt), now);
      if (since >= WORKS_STALL_DAYS) {
        items.push({
          id: `approved_no_quota:${project.id}`,
          kind: "approved_no_quota",
          projectId: project.id,
          condominiumId: project.condominiumId,
          condominiumName: condoName,
          projectNumber: project.number,
          title: project.title,
          referenceDate: toDateOnly(project.updatedAt),
          daysUntil: -since,
          urgency: "overdue",
          href,
        });
      }
    }

    if (project.status === "funded" && logs.length === 0) {
      const since = daysSince(toDateOnly(project.updatedAt), now);
      if (since >= WORKS_STALL_DAYS) {
        items.push({
          id: `funded_stall:${project.id}`,
          kind: "funded_stall",
          projectId: project.id,
          condominiumId: project.condominiumId,
          condominiumName: condoName,
          projectNumber: project.number,
          title: project.title,
          referenceDate: toDateOnly(project.updatedAt),
          daysUntil: -since,
          urgency: "overdue",
          href,
        });
      }
    }

    if (project.status === "in_progress" && logs.length > 0) {
      const lastLog = logs.reduce((latest, row) => {
        const date = toDateOnly(row.date);
        return date > latest ? date : latest;
      }, toDateOnly(logs[0]!.date));
      const since = daysSince(lastLog, now);
      if (since >= WORKS_STALL_DAYS) {
        items.push({
          id: `in_progress_stall:${project.id}`,
          kind: "in_progress_stall",
          projectId: project.id,
          condominiumId: project.condominiumId,
          condominiumName: condoName,
          projectNumber: project.number,
          title: project.title,
          referenceDate: lastLog,
          daysUntil: -since,
          urgency: "overdue",
          href,
        });
      }
    }
  }

  return items.sort((a, b) => {
    if (a.daysUntil !== b.daysUntil) return a.daysUntil - b.daysUntil;
    return KIND_ORDER[a.kind] - KIND_ORDER[b.kind];
  });
}
