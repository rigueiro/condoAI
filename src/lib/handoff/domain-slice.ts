import type { CollectionsState } from "@/lib/collections/types";
import { EMPTY_COLLECTIONS } from "@/lib/collections/types";
import type { FinanceState } from "@/lib/finance/types";
import { EMPTY_FINANCE } from "@/lib/finance/types";
import type { ComplianceState } from "@/lib/compliance/types";
import { EMPTY_COMPLIANCE } from "@/lib/compliance/types";
import type { OccurrencesState } from "@/lib/occurrences/types";
import { EMPTY_OCCURRENCES } from "@/lib/occurrences/types";
import type { AssembliesState } from "@/lib/assemblies/types";
import { EMPTY_ASSEMBLIES } from "@/lib/assemblies/types";
import type { OperationsState } from "@/lib/operations/types";
import { EMPTY_OPERATIONS } from "@/lib/operations/types";
import type { WorksState } from "@/lib/works/types";
import { EMPTY_WORKS } from "@/lib/works/types";
import type { BoardState } from "@/lib/board/types";
import { EMPTY_BOARD } from "@/lib/board/types";
import type { AnnouncementsState } from "@/lib/announcements/types";
import { EMPTY_ANNOUNCEMENTS } from "@/lib/announcements/types";
import type { RequestsState } from "@/lib/requests/types";
import { EMPTY_REQUESTS } from "@/lib/requests/types";
import type { LegalProcess } from "@/types";
import type { OwnerRemap } from "./portfolio-slice";
import { remapOwnerId } from "./portfolio-slice";

function byCondoId<T extends { condominiumId: string }>(
  items: T[] | undefined,
  condominiumId: string,
): { keep: T[]; move: T[] } {
  const list = Array.isArray(items) ? items : [];
  const keep: T[] = [];
  const move: T[] = [];
  for (const item of list) {
    if (item.condominiumId === condominiumId) move.push(item);
    else keep.push(item);
  }
  return { keep, move };
}

function mergeSeq(
  a: Record<string, number> | undefined,
  b: Record<string, number> | undefined,
): Record<string, number> {
  const out: Record<string, number> = { ...(a ?? {}) };
  for (const [key, value] of Object.entries(b ?? {})) {
    out[key] = Math.max(out[key] ?? 0, value);
  }
  return out;
}

export function sliceFinance(
  state: FinanceState | undefined,
  condominiumId: string,
): { keep: FinanceState; move: FinanceState } {
  const current = state ?? EMPTY_FINANCE;
  const budgets = byCondoId(current.budgets, condominiumId);
  const expenses = byCondoId(current.expenses, condominiumId);
  const accounts = byCondoId(current.accounts, condominiumId);
  const extraordinaryQuotas = byCondoId(
    current.extraordinaryQuotas,
    condominiumId,
  );
  const closedExercises = byCondoId(current.closedExercises, condominiumId);
  return {
    keep: {
      budgets: budgets.keep,
      expenses: expenses.keep,
      accounts: accounts.keep,
      extraordinaryQuotas: extraordinaryQuotas.keep,
      closedExercises: closedExercises.keep,
    },
    move: {
      budgets: budgets.move,
      expenses: expenses.move,
      accounts: accounts.move,
      extraordinaryQuotas: extraordinaryQuotas.move.map((row) => ({
        ...row,
        allocations: row.allocations.map((allocation) => ({
          ...allocation,
          ownerId: allocation.ownerId,
        })),
      })),
      closedExercises: closedExercises.move,
    },
  };
}

export function remapFinanceOwners(
  state: FinanceState,
  remap: OwnerRemap,
): FinanceState {
  if (Object.keys(remap.clonedByOldId).length === 0) return state;
  return {
    ...state,
    extraordinaryQuotas: state.extraordinaryQuotas.map((row) => ({
      ...row,
      allocations: row.allocations.map((allocation) => ({
        ...allocation,
        ownerId: remapOwnerId(allocation.ownerId, remap),
      })),
    })),
  };
}

export function mergeFinance(
  target: FinanceState | undefined,
  incoming: FinanceState,
): FinanceState {
  const base = target ?? EMPTY_FINANCE;
  return {
    budgets: [...base.budgets, ...incoming.budgets],
    expenses: [...base.expenses, ...incoming.expenses],
    accounts: [...base.accounts, ...incoming.accounts],
    extraordinaryQuotas: [
      ...base.extraordinaryQuotas,
      ...incoming.extraordinaryQuotas,
    ],
    closedExercises: [
      ...base.closedExercises,
      ...incoming.closedExercises,
    ],
  };
}

export function sliceCollections(
  state: CollectionsState | undefined,
  condominiumId: string,
  remap: OwnerRemap,
): { keep: CollectionsState; move: CollectionsState } {
  const current = state ?? EMPTY_COLLECTIONS;
  const exclusive = new Set(remap.movedOwnerIds);
  const clonedOld = new Set(Object.keys(remap.clonedByOldId));

  const charges = byCondoId(current.charges, condominiumId);
  const receipts = byCondoId(current.receipts, condominiumId);
  const certificates = byCondoId(current.certificates, condominiumId);
  const agreements = byCondoId(current.agreements, condominiumId);

  const movedQuotaIds = new Set<string>();
  const moveQuotas = [];
  const keepQuotas = [];
  for (const quota of current.quotas ?? []) {
    if (exclusive.has(quota.ownerId)) {
      moveQuotas.push(quota);
      movedQuotaIds.add(quota.id);
      continue;
    }
    if (clonedOld.has(quota.ownerId)) {
      // Copy (not move) so other condos on source keep history.
      moveQuotas.push({
        ...quota,
        id: `${quota.id}-handoff`,
        ownerId: remapOwnerId(quota.ownerId, remap),
      });
      keepQuotas.push(quota);
      continue;
    }
    keepQuotas.push(quota);
  }

  const moveDetails: CollectionsState["details"] = {};
  const keepDetails: CollectionsState["details"] = { ...current.details };
  for (const quotaId of movedQuotaIds) {
    if (current.details[quotaId]) {
      moveDetails[quotaId] = current.details[quotaId];
      delete keepDetails[quotaId];
    }
  }

  const remapCharge = <T extends { ownerId: string }>(row: T): T => ({
    ...row,
    ownerId: remapOwnerId(row.ownerId, remap),
  });

  return {
    keep: {
      quotas: keepQuotas,
      details: keepDetails,
      charges: charges.keep,
      receipts: receipts.keep,
      certificates: certificates.keep,
      agreements: agreements.keep,
      receiptSeqByYear: { ...current.receiptSeqByYear },
      creditNoteSeqByYear: { ...current.creditNoteSeqByYear },
      certificateSeqByYear: { ...current.certificateSeqByYear },
      agreementSeqByYear: { ...current.agreementSeqByYear },
      contactAttempts: [...(current.contactAttempts ?? [])],
      collectionsDigestDate: current.collectionsDigestDate ?? null,
      batchIdempotency: { ...(current.batchIdempotency ?? {}) },
      bankCsvColumnMap: current.bankCsvColumnMap ?? null,
    },
    move: {
      quotas: moveQuotas,
      details: moveDetails,
      charges: charges.move.map(remapCharge),
      receipts: receipts.move.map(remapCharge),
      certificates: certificates.move.map(remapCharge),
      agreements: agreements.move.map((row) => ({
        ...remapCharge(row),
        quotaIds: row.quotaIds.map((id) =>
          exclusive.has(
            current.quotas.find((quota) => quota.id === id)?.ownerId ?? "",
          )
            ? id
            : id,
        ),
      })),
      receiptSeqByYear: { ...current.receiptSeqByYear },
      creditNoteSeqByYear: { ...current.creditNoteSeqByYear },
      certificateSeqByYear: { ...current.certificateSeqByYear },
      agreementSeqByYear: { ...current.agreementSeqByYear },
      contactAttempts: [],
      collectionsDigestDate: null,
      batchIdempotency: {},
      bankCsvColumnMap: null,
    },
  };
}

export function mergeCollections(
  target: CollectionsState | undefined,
  incoming: CollectionsState,
): CollectionsState {
  const base = target ?? EMPTY_COLLECTIONS;
  return {
    quotas: [...base.quotas, ...incoming.quotas],
    details: { ...base.details, ...incoming.details },
    charges: [...base.charges, ...incoming.charges],
    receipts: [...base.receipts, ...incoming.receipts],
    certificates: [...base.certificates, ...incoming.certificates],
    agreements: [...base.agreements, ...incoming.agreements],
    receiptSeqByYear: mergeSeq(
      base.receiptSeqByYear,
      incoming.receiptSeqByYear,
    ),
    creditNoteSeqByYear: mergeSeq(
      base.creditNoteSeqByYear,
      incoming.creditNoteSeqByYear,
    ),
    certificateSeqByYear: mergeSeq(
      base.certificateSeqByYear,
      incoming.certificateSeqByYear,
    ),
    agreementSeqByYear: mergeSeq(
      base.agreementSeqByYear,
      incoming.agreementSeqByYear,
    ),
    contactAttempts: [
      ...(base.contactAttempts ?? []),
      ...(incoming.contactAttempts ?? []),
    ],
    collectionsDigestDate:
      incoming.collectionsDigestDate ?? base.collectionsDigestDate ?? null,
    batchIdempotency: {
      ...(base.batchIdempotency ?? {}),
      ...(incoming.batchIdempotency ?? {}),
    },
    bankCsvColumnMap:
      incoming.bankCsvColumnMap ?? base.bankCsvColumnMap ?? null,
  };
}

export function sliceByCondoArray<T extends { condominiumId: string }>(
  items: T[] | undefined,
  condominiumId: string,
): { keep: T[]; move: T[] } {
  return byCondoId(items, condominiumId);
}

export function sliceCompliance(
  state: ComplianceState | undefined,
  condominiumId: string,
) {
  const current = state ?? EMPTY_COMPLIANCE;
  const policies = byCondoId(current.policies, condominiumId);
  const certificates = byCondoId(current.certificates, condominiumId);
  return {
    keep: {
      policies: policies.keep,
      certificates: certificates.keep,
      complianceDigestDate: current.complianceDigestDate ?? null,
    },
    move: {
      policies: policies.move,
      certificates: certificates.move,
      complianceDigestDate: null,
    },
  };
}

export function mergeCompliance(
  target: ComplianceState | undefined,
  incoming: ComplianceState,
): ComplianceState {
  const base = target ?? EMPTY_COMPLIANCE;
  return {
    policies: [...base.policies, ...incoming.policies],
    certificates: [...base.certificates, ...incoming.certificates],
    complianceDigestDate:
      incoming.complianceDigestDate ?? base.complianceDigestDate ?? null,
  };
}

export function sliceOccurrences(
  state: OccurrencesState | undefined,
  condominiumId: string,
  remap: OwnerRemap,
) {
  const current = state ?? EMPTY_OCCURRENCES;
  const split = byCondoId(current.occurrences, condominiumId);
  return {
    keep: { occurrences: split.keep },
    move: {
      occurrences: split.move.map((row) =>
        row.ownerId
          ? { ...row, ownerId: remapOwnerId(row.ownerId, remap) }
          : row,
      ),
    },
  };
}

export function mergeOccurrences(
  target: OccurrencesState | undefined,
  incoming: OccurrencesState,
): OccurrencesState {
  const base = target ?? EMPTY_OCCURRENCES;
  return { occurrences: [...base.occurrences, ...incoming.occurrences] };
}

export function sliceAssemblies(
  state: AssembliesState | undefined,
  condominiumId: string,
  remap: OwnerRemap,
) {
  const current = state ?? EMPTY_ASSEMBLIES;
  const split = byCondoId(current.assemblies, condominiumId);
  const remapAttendance = (assembly: (typeof split.move)[number]) => {
    if (Object.keys(remap.clonedByOldId).length === 0) return assembly;
    return {
      ...assembly,
      attendance: (assembly.attendance ?? []).map((row) => ({
        ...row,
        ownerId: remapOwnerId(row.ownerId, remap),
        representedByOwnerId: row.representedByOwnerId
          ? remapOwnerId(row.representedByOwnerId, remap)
          : null,
      })),
      votes: (assembly.votes ?? []).map((item) => {
        const ballots: Record<string, (typeof item.ballots)[string]> = {};
        for (const [ownerId, choice] of Object.entries(item.ballots ?? {})) {
          ballots[remapOwnerId(ownerId, remap)] = choice;
        }
        return { ...item, ballots };
      }),
      summons: assembly.summons
        ? {
            ...assembly.summons,
            signedByOwnerId: assembly.summons.signedByOwnerId
              ? remapOwnerId(assembly.summons.signedByOwnerId, remap)
              : null,
          }
        : assembly.summons,
    };
  };
  return {
    keep: { assemblies: split.keep },
    move: { assemblies: split.move.map(remapAttendance) },
  };
}

export function mergeAssemblies(
  target: AssembliesState | undefined,
  incoming: AssembliesState,
): AssembliesState {
  const base = target ?? EMPTY_ASSEMBLIES;
  return { assemblies: [...base.assemblies, ...incoming.assemblies] };
}

export function sliceOperations(
  state: OperationsState | undefined,
  condominiumId: string,
) {
  const current = state ?? EMPTY_OPERATIONS;
  const vendors = byCondoId(current.vendors, condominiumId);
  const contracts = byCondoId(current.contracts, condominiumId);
  const equipment = byCondoId(current.equipment, condominiumId);
  return {
    keep: {
      vendors: vendors.keep,
      contracts: contracts.keep,
      equipment: equipment.keep,
    },
    move: {
      vendors: vendors.move,
      contracts: contracts.move,
      equipment: equipment.move,
    },
  };
}

export function mergeOperations(
  target: OperationsState | undefined,
  incoming: OperationsState,
): OperationsState {
  const base = target ?? EMPTY_OPERATIONS;
  return {
    vendors: [...base.vendors, ...incoming.vendors],
    contracts: [...base.contracts, ...incoming.contracts],
    equipment: [...base.equipment, ...incoming.equipment],
  };
}

export function sliceWorks(
  state: WorksState | undefined,
  condominiumId: string,
) {
  const current = state ?? EMPTY_WORKS;
  const projects = byCondoId(current.projects, condominiumId);
  const interventions = byCondoId(current.interventions, condominiumId);
  return {
    keep: {
      projects: projects.keep,
      interventions: interventions.keep,
      seqByYear: { ...current.seqByYear },
    },
    move: {
      projects: projects.move,
      interventions: interventions.move,
      seqByYear: { ...current.seqByYear },
    },
  };
}

export function mergeWorks(
  target: WorksState | undefined,
  incoming: WorksState,
): WorksState {
  const base = target ?? EMPTY_WORKS;
  return {
    projects: [...base.projects, ...incoming.projects],
    interventions: [...base.interventions, ...incoming.interventions],
    seqByYear: mergeSeq(base.seqByYear, incoming.seqByYear),
  };
}

export function sliceBoard(
  state: BoardState | undefined,
  condominiumId: string,
  remap: OwnerRemap,
) {
  const current = state ?? EMPTY_BOARD;
  const split = byCondoId(current.mandates, condominiumId);
  return {
    keep: { mandates: split.keep, seqByYear: { ...current.seqByYear } },
    move: {
      mandates: split.move.map((mandate) => ({
        ...mandate,
        seats: (mandate.seats ?? []).map((seat) => ({
          ...seat,
          ownerId: remapOwnerId(seat.ownerId, remap),
        })),
      })),
      seqByYear: { ...current.seqByYear },
    },
  };
}

export function mergeBoard(
  target: BoardState | undefined,
  incoming: BoardState,
): BoardState {
  const base = target ?? EMPTY_BOARD;
  return {
    mandates: [...base.mandates, ...incoming.mandates],
    seqByYear: mergeSeq(base.seqByYear, incoming.seqByYear),
  };
}

export function sliceAnnouncements(
  state: AnnouncementsState | undefined,
  condominiumId: string,
) {
  const current = state ?? EMPTY_ANNOUNCEMENTS;
  const split = byCondoId(current.announcements, condominiumId);
  return {
    keep: { announcements: split.keep },
    move: { announcements: split.move },
  };
}

export function mergeAnnouncements(
  target: AnnouncementsState | undefined,
  incoming: AnnouncementsState,
): AnnouncementsState {
  const base = target ?? EMPTY_ANNOUNCEMENTS;
  return {
    announcements: [...base.announcements, ...incoming.announcements],
  };
}

export function sliceRequests(
  state: RequestsState | undefined,
  condominiumId: string,
  remap: OwnerRemap,
) {
  const current = state ?? EMPTY_REQUESTS;
  const split = byCondoId(current.requests, condominiumId);
  return {
    keep: { requests: split.keep },
    move: {
      requests: split.move.map((row) =>
        row.ownerId
          ? { ...row, ownerId: remapOwnerId(row.ownerId, remap) }
          : row,
      ),
    },
  };
}

export function mergeRequests(
  target: RequestsState | undefined,
  incoming: RequestsState,
): RequestsState {
  const base = target ?? EMPTY_REQUESTS;
  return { requests: [...base.requests, ...incoming.requests] };
}

export function sliceLegalProcesses(
  items: LegalProcess[] | undefined,
  condominiumId: string,
): { keep: LegalProcess[]; move: LegalProcess[] } {
  return byCondoId(items, condominiumId);
}
