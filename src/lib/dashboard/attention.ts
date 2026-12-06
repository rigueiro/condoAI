import type { Assembly } from "@/lib/assemblies/types";
import type { MandateAttentionItem } from "@/lib/board/views";
import type { AttentionItem as ComplianceAttentionItem } from "@/lib/compliance/types";
import type { DraftBudgetItem } from "@/lib/finance/types";
import type { ContractAttentionItem } from "@/lib/operations/types";
import type { OccurrenceAttentionItem } from "@/lib/occurrences/views";
import type { RequestAttentionItem } from "@/lib/requests/views";
import type { WorksAttentionItem } from "@/lib/works/types";
import type { OverdueItem } from "@/lib/collections/types";
import type { Condominium } from "@/types";

function boardHref(condominiumId: string): string {
  return `/properties-management/${condominiumId}?tab=board`;
}

/** Domain buckets shown on the action-oriented dashboard. */
export type AttentionCategory =
  | "collections"
  | "finance"
  | "assemblies"
  | "board"
  | "compliance"
  | "contracts"
  | "works"
  | "occurrences"
  | "requests";

export type AttentionUrgency = "overdue" | "due-soon" | "info";

export type DashboardAttentionItem = {
  id: string;
  category: AttentionCategory;
  urgency: AttentionUrgency;
  condominiumId: string | null;
  condominiumName: string | null;
  title: string;
  detail: string | null;
  href: string;
  /** Higher = more urgent. Used for sorting. */
  rank: number;
};

export type CondoPulse = {
  condominiumId: string;
  condominiumName: string;
  unitCount: number;
  attentionCount: number;
  overdueCount: number;
  overdueAmount: number;
  categories: AttentionCategory[];
};

export type AttentionBuildInput = {
  condominiums: Condominium[];
  overdueItems: OverdueItem[];
  draftBudgets: DraftBudgetItem[];
  assemblies: Assembly[];
  mandates: MandateAttentionItem[];
  compliance: ComplianceAttentionItem[];
  contracts: ContractAttentionItem[];
  works: WorksAttentionItem[];
  occurrences: OccurrenceAttentionItem[];
  requests: RequestAttentionItem[];
};

const CATEGORY_BASE_RANK: Record<AttentionCategory, number> = {
  collections: 900,
  occurrences: 800,
  requests: 780,
  assemblies: 700,
  finance: 650,
  board: 600,
  works: 550,
  compliance: 500,
  contracts: 450,
};

const URGENCY_BONUS: Record<AttentionUrgency, number> = {
  overdue: 100,
  "due-soon": 40,
  info: 0,
};

function urgencyRank(urgency: AttentionUrgency, category: AttentionCategory): number {
  return CATEGORY_BASE_RANK[category] + URGENCY_BONUS[urgency];
}

function assemblyAttention(
  assemblies: Assembly[],
  nameById: Map<string, string>,
): DashboardAttentionItem[] {
  return assemblies
    .filter((row) => row.status !== "closed")
    .map((row) => {
      const urgency: AttentionUrgency =
        row.status === "in_session"
          ? "overdue"
          : row.status === "draft"
            ? "due-soon"
            : "info";
      return {
        id: `assembly-${row.id}`,
        category: "assemblies" as const,
        urgency,
        condominiumId: row.condominiumId,
        condominiumName: nameById.get(row.condominiumId) ?? row.condominiumId,
        title: row.title,
        detail: row.scheduledDate || null,
        href: `/assemblies/${row.id}`,
        rank: urgencyRank(urgency, "assemblies"),
      };
    });
}

/**
 * Flattens domain attention into one ranked queue for the manager dashboard.
 * Collections are summarised per condominium (not one row per quota) so the
 * queue stays scannable; the overdue chase widget handles individual quotas.
 */
export function buildDashboardAttention(
  input: AttentionBuildInput,
): DashboardAttentionItem[] {
  const nameById = new Map(
    input.condominiums.map((condo) => [condo.id, condo.name]),
  );
  const items: DashboardAttentionItem[] = [];

  const idByName = new Map(
    input.condominiums.map((condo) => [condo.name, condo.id]),
  );
  const overdueByCondo = new Map<
    string,
    { count: number; amount: number; name: string; condominiumId: string | null }
  >();
  for (const row of input.overdueItems) {
    const condominiumId =
      row.propertyId ?? idByName.get(row.property) ?? null;
    const key = condominiumId ?? `name:${row.property}`;
    const existing = overdueByCondo.get(key) ?? {
      count: 0,
      amount: 0,
      name: row.property,
      condominiumId,
    };
    existing.count += 1;
    existing.amount += row.amount;
    overdueByCondo.set(key, existing);
  }
  for (const [key, summary] of overdueByCondo) {
    items.push({
      id: `collections-${key}`,
      category: "collections",
      urgency: "overdue",
      condominiumId: summary.condominiumId,
      condominiumName: summary.name,
      title: summary.name,
      detail: null,
      href: "/payment-tracking?focus=overdue",
      rank: urgencyRank("overdue", "collections") + Math.min(summary.count, 20),
    });
  }

  for (const row of input.draftBudgets) {
    items.push({
      id: `finance-${row.id}`,
      category: "finance",
      urgency: "due-soon",
      condominiumId: row.condominiumId,
      condominiumName: row.condominiumName,
      title: row.condominiumName,
      detail: String(row.year),
      href: "/finance?tab=attention",
      rank: urgencyRank("due-soon", "finance"),
    });
  }

  items.push(...assemblyAttention(input.assemblies, nameById));

  for (const row of input.mandates) {
    const urgency: AttentionUrgency =
      row.kind === "expiring" ? "due-soon" : "overdue";
    items.push({
      id: `board-${row.id}`,
      category: "board",
      urgency,
      condominiumId: row.condominiumId,
      condominiumName: row.condominiumName,
      title: row.condominiumName,
      detail: row.presidenteName,
      href: boardHref(row.condominiumId),
      rank: urgencyRank(urgency, "board"),
    });
  }

  for (const row of input.compliance) {
    items.push({
      id: `compliance-${row.id}`,
      category: "compliance",
      urgency: row.urgency,
      condominiumId: row.condominiumId,
      condominiumName: row.condominiumName,
      title: row.title,
      detail: row.detail,
      href: "/compliance?tab=attention",
      rank: urgencyRank(row.urgency, "compliance"),
    });
  }

  for (const row of input.contracts) {
    items.push({
      id: `contracts-${row.id}`,
      category: "contracts",
      urgency: row.urgency,
      condominiumId: row.condominiumId,
      condominiumName: row.condominiumName,
      title: row.vendorName,
      detail: row.service,
      href: "/operations?tab=attention",
      rank: urgencyRank(row.urgency, "contracts"),
    });
  }

  for (const row of input.works) {
    items.push({
      id: `works-${row.id}`,
      category: "works",
      urgency: row.urgency,
      condominiumId: row.condominiumId,
      condominiumName: row.condominiumName,
      title: row.title,
      detail: row.projectNumber,
      href: row.href,
      rank: urgencyRank(row.urgency, "works"),
    });
  }

  for (const row of input.occurrences) {
    items.push({
      id: `occurrence-${row.id}`,
      category: "occurrences",
      urgency: row.urgency,
      condominiumId: row.condominiumId,
      condominiumName: row.condominiumName,
      title: row.title,
      detail: null,
      href: row.href,
      rank: urgencyRank(row.urgency, "occurrences"),
    });
  }

  for (const row of input.requests) {
    items.push({
      id: `request-${row.id}`,
      category: "requests",
      urgency: row.urgency,
      condominiumId: row.condominiumId,
      condominiumName: row.condominiumName,
      title: row.title,
      detail: row.requesterName,
      href: row.href,
      rank: urgencyRank(row.urgency, "requests"),
    });
  }

  return items.sort(
    (a, b) =>
      b.rank - a.rank ||
      (a.condominiumName ?? "").localeCompare(b.condominiumName ?? "") ||
      a.id.localeCompare(b.id),
  );
}

/** Per-condominium pulse for the multi-building overview strip. */
export function buildCondoPulses(
  condominiums: Condominium[],
  attention: DashboardAttentionItem[],
  overdueItems: OverdueItem[],
): CondoPulse[] {
  return condominiums
    .map((condo) => {
      const condoItems = attention.filter(
        (item) => item.condominiumId === condo.id,
      );
      const overdue = overdueItems.filter(
        (item) => item.propertyId === condo.id || item.property === condo.name,
      );
      const categories = [
        ...new Set(condoItems.map((item) => item.category)),
      ] as AttentionCategory[];
      return {
        condominiumId: condo.id,
        condominiumName: condo.name,
        unitCount: condo.numberOfUnits,
        attentionCount: condoItems.length,
        overdueCount: overdue.length,
        overdueAmount: overdue.reduce((sum, item) => sum + item.amount, 0),
        categories,
      };
    })
    .sort(
      (a, b) =>
        b.attentionCount - a.attentionCount ||
        b.overdueAmount - a.overdueAmount ||
        a.condominiumName.localeCompare(b.condominiumName),
    );
}

export function countByCategory(
  items: DashboardAttentionItem[],
): Partial<Record<AttentionCategory, number>> {
  const counts: Partial<Record<AttentionCategory, number>> = {};
  for (const item of items) {
    counts[item.category] = (counts[item.category] ?? 0) + 1;
  }
  return counts;
}
