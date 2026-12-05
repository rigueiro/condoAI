export const HANDOFF_STATUSES = [
  "pending",
  "accepted",
  "declined",
  "expired",
  "cancelled",
] as const;

export type CondoHandoffStatus = (typeof HANDOFF_STATUSES)[number];

export const DEFAULT_TRANSITION_MONTHS = 3;
export const MIN_TRANSITION_MONTHS = 1;
export const MAX_TRANSITION_MONTHS = 12;
/** Pending offers expire if not accepted. */
export const HANDOFF_OFFER_DAYS = 30;

export type CondoHandoffOffer = {
  id: string;
  condominiumId: string;
  condominiumName: string;
  sourceHostEmail: string;
  targetHostEmail: string;
  transitionMonths: number;
  status: CondoHandoffStatus;
  createdAt: string;
  expiresAt: string;
  acceptedAt: string | null;
  declinedAt: string | null;
  /** Set when accept migrates the condo. */
  transitionUntil: string | null;
};

export type CondoHandoffMovedCounts = {
  units: number;
  owners: number;
  ownersCloned: number;
  budgets: number;
  expenses: number;
  accounts: number;
  extraordinaryQuotas: number;
  quotas: number;
  charges: number;
  receipts: number;
  certificates: number;
  agreements: number;
  assemblies: number;
  occurrences: number;
  policies: number;
  complianceCertificates: number;
  vendors: number;
  contracts: number;
  equipment: number;
  worksProjects: number;
  interventions: number;
  mandates: number;
  announcements: number;
  requests: number;
  legalProcesses: number;
  portalMemberships: number;
};

export function isCondoHandoffStatus(
  value: unknown,
): value is CondoHandoffStatus {
  return (
    typeof value === "string" &&
    (HANDOFF_STATUSES as readonly string[]).includes(value)
  );
}

export function clampTransitionMonths(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return DEFAULT_TRANSITION_MONTHS;
  return Math.min(
    MAX_TRANSITION_MONTHS,
    Math.max(MIN_TRANSITION_MONTHS, Math.round(n)),
  );
}

export function addMonthsIso(fromIso: string, months: number): string {
  const date = new Date(fromIso);
  if (Number.isNaN(date.getTime())) {
    const fallback = new Date();
    fallback.setUTCMonth(fallback.getUTCMonth() + months);
    return fallback.toISOString();
  }
  const next = new Date(date.getTime());
  next.setUTCMonth(next.getUTCMonth() + months);
  return next.toISOString();
}

export function addDaysIso(fromIso: string, days: number): string {
  const date = new Date(fromIso);
  if (Number.isNaN(date.getTime())) {
    const fallback = new Date();
    fallback.setUTCDate(fallback.getUTCDate() + days);
    return fallback.toISOString();
  }
  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString();
}
