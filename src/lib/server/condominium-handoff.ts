import { EMPTY_PORTFOLIO, type Portfolio } from "@/lib/portfolio/types";
import {
  addDaysIso,
  addMonthsIso,
  clampTransitionMonths,
  DEFAULT_TRANSITION_MONTHS,
  HANDOFF_OFFER_DAYS,
  type CondoHandoffMovedCounts,
  type CondoHandoffOffer,
} from "@/lib/handoff/types";
import {
  mergePortfolioSlice,
  slicePortfolioForHandoff,
} from "@/lib/handoff/portfolio-slice";
import {
  mergeAnnouncements,
  mergeAssemblies,
  mergeBoard,
  mergeCollections,
  mergeCompliance,
  mergeFinance,
  mergeOccurrences,
  mergeOperations,
  mergeRequests,
  mergeWorks,
  remapFinanceOwners,
  sliceAnnouncements,
  sliceAssemblies,
  sliceBoard,
  sliceCollections,
  sliceCompliance,
  sliceFinance,
  sliceLegalProcesses,
  sliceOccurrences,
  sliceOperations,
  sliceRequests,
  sliceWorks,
} from "@/lib/handoff/domain-slice";
import type { CondoMembership } from "@/lib/memberships/types";
import type { OrgTeamMember } from "@/lib/team/types";
import { readStore, updateStore, type StoreDocument } from "./store";

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function nowIso(): string {
  return new Date().toISOString();
}

function emptyCounts(): CondoHandoffMovedCounts {
  return {
    units: 0,
    owners: 0,
    ownersCloned: 0,
    budgets: 0,
    expenses: 0,
    accounts: 0,
    extraordinaryQuotas: 0,
    quotas: 0,
    charges: 0,
    receipts: 0,
    certificates: 0,
    agreements: 0,
    assemblies: 0,
    occurrences: 0,
    policies: 0,
    complianceCertificates: 0,
    vendors: 0,
    contracts: 0,
    equipment: 0,
    worksProjects: 0,
    interventions: 0,
    mandates: 0,
    announcements: 0,
    requests: 0,
    legalProcesses: 0,
    portalMemberships: 0,
  };
}

function listHandoffsForHost(
  store: StoreDocument,
  hostEmail: string,
): CondoHandoffOffer[] {
  return store.condoHandoffs[normalizeEmail(hostEmail)] ?? [];
}

function expireStaleOffers(
  offers: CondoHandoffOffer[],
  now: string,
): CondoHandoffOffer[] {
  return offers.map((offer) => {
    if (offer.status === "pending" && offer.expiresAt < now) {
      return { ...offer, status: "expired" as const };
    }
    return offer;
  });
}

function portfolioOf(store: StoreDocument, email: string): Portfolio {
  return store.portfolios[normalizeEmail(email)] ?? { ...EMPTY_PORTFOLIO };
}

function accountExists(store: StoreDocument, email: string): boolean {
  return Boolean(store.accounts[normalizeEmail(email)]);
}

export function offerCondoHandoff(
  sourceHostEmail: string,
  input: {
    condominiumId: string;
    targetHostEmail: string;
    transitionMonths?: unknown;
    confirmTransfer?: boolean;
  },
): CondoHandoffOffer {
  if (!input.confirmTransfer) throw new Error("badRequest");
  const source = normalizeEmail(sourceHostEmail);
  const target = normalizeEmail(input.targetHostEmail);
  if (!target || !target.includes("@")) throw new Error("badRequest");
  if (target === source) throw new Error("cannotHandoffToSelf");
  if (!accountExists(readStore(), target)) throw new Error("targetHostNotFound");

  const transitionMonths = clampTransitionMonths(
    input.transitionMonths ?? DEFAULT_TRANSITION_MONTHS,
  );
  const now = nowIso();

  let created: CondoHandoffOffer | null = null;

  updateStore((store) => {
    const portfolio = portfolioOf(store, source);
    const condo = portfolio.condominiums.find(
      (row) => row.id === input.condominiumId,
    );
    if (!condo) throw new Error("condominiumNotFound");

    const current = expireStaleOffers(listHandoffsForHost(store, source), now);
    const pending = current.find(
      (offer) =>
        offer.condominiumId === input.condominiumId &&
        offer.status === "pending",
    );
    if (pending) throw new Error("handoffPending");

    created = {
      id: crypto.randomUUID(),
      condominiumId: input.condominiumId,
      condominiumName: condo.name,
      sourceHostEmail: source,
      targetHostEmail: target,
      transitionMonths,
      status: "pending",
      createdAt: now,
      expiresAt: addDaysIso(now, HANDOFF_OFFER_DAYS),
      acceptedAt: null,
      declinedAt: null,
      transitionUntil: null,
    };
    store.condoHandoffs[source] = [...current, created];
  });

  if (!created) throw new Error("badRequest");
  return created;
}

export function listPendingHandoffsForTarget(
  targetEmail: string,
): CondoHandoffOffer[] {
  const target = normalizeEmail(targetEmail);
  const now = nowIso();
  const store = readStore();
  const pending: CondoHandoffOffer[] = [];

  updateStore((doc) => {
    for (const host of Object.keys(doc.condoHandoffs)) {
      doc.condoHandoffs[host] = expireStaleOffers(
        doc.condoHandoffs[host] ?? [],
        now,
      );
    }
  });

  const refreshed = readStore();
  for (const offers of Object.values(refreshed.condoHandoffs)) {
    for (const offer of offers) {
      if (offer.targetHostEmail === target && offer.status === "pending") {
        pending.push(offer);
      }
    }
  }
  return pending.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function listHandoffsForSource(
  sourceHostEmail: string,
): CondoHandoffOffer[] {
  const source = normalizeEmail(sourceHostEmail);
  const now = nowIso();
  updateStore((store) => {
    store.condoHandoffs[source] = expireStaleOffers(
      listHandoffsForHost(store, source),
      now,
    );
  });
  return (readStore().condoHandoffs[source] ?? []).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

export function declineCondoHandoff(
  targetEmail: string,
  handoffId: string,
): CondoHandoffOffer {
  const target = normalizeEmail(targetEmail);
  const now = nowIso();
  let declined: CondoHandoffOffer | null = null;

  updateStore((store) => {
    for (const host of Object.keys(store.condoHandoffs)) {
      const offers = expireStaleOffers(store.condoHandoffs[host] ?? [], now);
      const index = offers.findIndex((offer) => offer.id === handoffId);
      if (index < 0) {
        store.condoHandoffs[host] = offers;
        continue;
      }
      const offer = offers[index];
      if (offer.targetHostEmail !== target) throw new Error("forbidden");
      if (offer.status !== "pending") {
        if (offer.status === "expired") throw new Error("handoffExpired");
        throw new Error("handoffNotFound");
      }
      const next = {
        ...offer,
        status: "declined" as const,
        declinedAt: now,
      };
      offers[index] = next;
      store.condoHandoffs[host] = offers;
      declined = next;
      return;
    }
  });

  if (!declined) throw new Error("handoffNotFound");
  return declined;
}

function migrateMemberships(
  store: StoreDocument,
  source: string,
  target: string,
  condominiumId: string,
): number {
  const fromList = [...(store.membershipsByHost[source] ?? [])];
  const stay: CondoMembership[] = [];
  const moving: CondoMembership[] = [];
  for (const membership of fromList) {
    if (membership.condominiumId === condominiumId) {
      moving.push({
        ...membership,
        hostEmail: target,
      });
    } else {
      stay.push(membership);
    }
  }
  store.membershipsByHost[source] = stay;

  const targetList = [...(store.membershipsByHost[target] ?? [])];
  const existingKeys = new Set(
    targetList.map(
      (row) => `${row.memberEmail}:${row.condominiumId}:${row.role}`,
    ),
  );
  for (const membership of moving) {
    const key = `${membership.memberEmail}:${membership.condominiumId}:${membership.role}`;
    if (existingKeys.has(key)) continue;
    targetList.push(membership);
    existingKeys.add(key);
  }
  store.membershipsByHost[target] = targetList;
  return moving.length;
}

function inviteSourceAsTransitionManager(
  store: StoreDocument,
  targetHost: string,
  sourceEmail: string,
  transitionUntil: string,
): void {
  const hostKey = normalizeEmail(targetHost);
  const memberKey = normalizeEmail(sourceEmail);
  const team = [...(store.orgTeamsByHost[hostKey] ?? [])];
  const existing = team.find(
    (member) =>
      member.memberEmail === memberKey && member.status !== "inactive",
  );
  if (existing) {
    const next: OrgTeamMember = {
      ...existing,
      role: existing.role === "owner" ? "manager" : existing.role,
      status: "active",
      transitionUntil,
      activatedAt: existing.activatedAt ?? nowIso(),
    };
    store.orgTeamsByHost[hostKey] = team.map((member) =>
      member.id === existing.id ? next : member,
    );
    return;
  }

  const account = store.accounts[memberKey];
  const invited: OrgTeamMember = {
    id: crypto.randomUUID(),
    memberEmail: memberKey,
    displayName: account?.name ?? memberKey.split("@")[0] ?? memberKey,
    role: "manager",
    status: "active",
    invitedAt: nowIso(),
    activatedAt: nowIso(),
    transitionUntil,
  };
  store.orgTeamsByHost[hostKey] = [...team, invited];
}

export function acceptCondoHandoff(
  targetEmail: string,
  input: { handoffId: string; confirmTransfer?: boolean },
): { offer: CondoHandoffOffer; moved: CondoHandoffMovedCounts } {
  if (!input.confirmTransfer) throw new Error("badRequest");
  const target = normalizeEmail(targetEmail);
  const now = nowIso();
  const moved = emptyCounts();
  let accepted: CondoHandoffOffer | null = null;

  updateStore((store) => {
    let offer: CondoHandoffOffer | null = null;
    let sourceHost = "";

    for (const host of Object.keys(store.condoHandoffs)) {
      const offers = expireStaleOffers(store.condoHandoffs[host] ?? [], now);
      store.condoHandoffs[host] = offers;
      const found = offers.find((row) => row.id === input.handoffId);
      if (found) {
        offer = found;
        sourceHost = normalizeEmail(host);
        break;
      }
    }

    if (!offer) throw new Error("handoffNotFound");
    if (offer.targetHostEmail !== target) throw new Error("forbidden");
    if (offer.status === "expired") throw new Error("handoffExpired");
    if (offer.status !== "pending") throw new Error("handoffNotFound");

    const source = normalizeEmail(offer.sourceHostEmail || sourceHost);
    if (source === target) throw new Error("cannotHandoffToSelf");
    if (!accountExists(store, target)) throw new Error("targetHostNotFound");

    const sourcePortfolio = portfolioOf(store, source);
    const slice = slicePortfolioForHandoff(sourcePortfolio, offer.condominiumId);
    moved.units = slice.units.length;
    moved.owners = slice.ownersForTarget.length;
    moved.ownersCloned = Object.keys(slice.remap.clonedByOldId).length;

    let targetPortfolio = portfolioOf(store, target);
    if (targetPortfolio.condominiums.some((c) => c.id === offer!.condominiumId)) {
      throw new Error("condominiumIdTaken");
    }
    targetPortfolio = mergePortfolioSlice(targetPortfolio, slice);
    if (!targetPortfolio.organization) {
      const accountName = store.accounts[target]?.name;
      targetPortfolio = {
        ...targetPortfolio,
        organization: sourcePortfolio.organization
          ? {
              ...sourcePortfolio.organization,
              name:
                accountName?.trim() ||
                `${slice.condo.name} — administração`,
            }
          : {
              name:
                accountName?.trim() ||
                `${slice.condo.name} — administração`,
              legalName: "",
              taxId: "",
              email: target,
              phone: "",
              website: "",
              addressLine1: slice.condo.address?.street ?? "",
              city: slice.condo.address?.municipality ?? "",
              postalCode: slice.condo.address?.postalCode ?? "",
              country: "PT",
            },
      };
    }
    if (targetPortfolio.onboardingStep !== "complete") {
      targetPortfolio = { ...targetPortfolio, onboardingStep: "complete" };
    }

    const finance = sliceFinance(store.finance[source], offer.condominiumId);
    const financeMove = remapFinanceOwners(finance.move, slice.remap);
    moved.budgets = financeMove.budgets.length;
    moved.expenses = financeMove.expenses.length;
    moved.accounts = financeMove.accounts.length;
    moved.extraordinaryQuotas = financeMove.extraordinaryQuotas.length;

    const collections = sliceCollections(
      store.collections[source],
      offer.condominiumId,
      slice.remap,
    );
    moved.quotas = collections.move.quotas.length;
    moved.charges = collections.move.charges.length;
    moved.receipts = collections.move.receipts.length;
    moved.certificates = collections.move.certificates.length;
    moved.agreements = collections.move.agreements.length;

    const compliance = sliceCompliance(
      store.compliance[source],
      offer.condominiumId,
    );
    moved.policies = compliance.move.policies.length;
    moved.complianceCertificates = compliance.move.certificates.length;

    const occurrences = sliceOccurrences(
      store.occurrences[source],
      offer.condominiumId,
      slice.remap,
    );
    moved.occurrences = occurrences.move.occurrences.length;

    const assemblies = sliceAssemblies(
      store.assemblies[source],
      offer.condominiumId,
      slice.remap,
    );
    moved.assemblies = assemblies.move.assemblies.length;

    const operations = sliceOperations(
      store.operations[source],
      offer.condominiumId,
    );
    moved.vendors = operations.move.vendors.length;
    moved.contracts = operations.move.contracts.length;
    moved.equipment = operations.move.equipment.length;

    const works = sliceWorks(store.works[source], offer.condominiumId);
    moved.worksProjects = works.move.projects.length;
    moved.interventions = works.move.interventions.length;

    const board = sliceBoard(
      store.board[source],
      offer.condominiumId,
      slice.remap,
    );
    moved.mandates = board.move.mandates.length;

    const announcements = sliceAnnouncements(
      store.announcements[source],
      offer.condominiumId,
    );
    moved.announcements = announcements.move.announcements.length;

    const requests = sliceRequests(
      store.requests[source],
      offer.condominiumId,
      slice.remap,
    );
    moved.requests = requests.move.requests.length;

    const legal = sliceLegalProcesses(
      store.legalProcessesByHost[source],
      offer.condominiumId,
    );
    const legalMove = legal.move.map((row) => ({
      ...row,
      ownerId: slice.remap.clonedByOldId[row.ownerId] ?? row.ownerId,
    }));
    moved.legalProcesses = legalMove.length;

    store.portfolios[source] = slice.sourceAfter;
    store.portfolios[target] = targetPortfolio;

    store.finance[source] = finance.keep;
    store.finance[target] = mergeFinance(store.finance[target], financeMove);

    store.collections[source] = collections.keep;
    store.collections[target] = mergeCollections(
      store.collections[target],
      collections.move,
    );

    store.compliance[source] = compliance.keep;
    store.compliance[target] = mergeCompliance(
      store.compliance[target],
      compliance.move,
    );

    store.occurrences[source] = occurrences.keep;
    store.occurrences[target] = mergeOccurrences(
      store.occurrences[target],
      occurrences.move,
    );

    store.assemblies[source] = assemblies.keep;
    store.assemblies[target] = mergeAssemblies(
      store.assemblies[target],
      assemblies.move,
    );

    store.operations[source] = operations.keep;
    store.operations[target] = mergeOperations(
      store.operations[target],
      operations.move,
    );

    store.works[source] = works.keep;
    store.works[target] = mergeWorks(store.works[target], works.move);

    store.board[source] = board.keep;
    store.board[target] = mergeBoard(store.board[target], board.move);

    store.announcements[source] = announcements.keep;
    store.announcements[target] = mergeAnnouncements(
      store.announcements[target],
      announcements.move,
    );

    store.requests[source] = requests.keep;
    store.requests[target] = mergeRequests(
      store.requests[target],
      requests.move,
    );

    store.legalProcessesByHost[source] = legal.keep;
    store.legalProcessesByHost[target] = [
      ...(store.legalProcessesByHost[target] ?? []),
      ...legalMove,
    ];

    moved.portalMemberships = migrateMemberships(
      store,
      source,
      target,
      offer.condominiumId,
    );

    const transitionUntil = addMonthsIso(now, offer.transitionMonths);
    inviteSourceAsTransitionManager(store, target, source, transitionUntil);

    const offers = store.condoHandoffs[source] ?? [];
    const index = offers.findIndex((row) => row.id === offer!.id);
    accepted = {
      ...offer,
      status: "accepted",
      acceptedAt: now,
      transitionUntil,
    };
    if (index >= 0) {
      const next = offers.slice();
      next[index] = accepted;
      store.condoHandoffs[source] = next;
    }
  });

  if (!accepted) throw new Error("handoffNotFound");
  return { offer: accepted, moved };
}

export function cancelCondoHandoffOffer(
  sourceHostEmail: string,
  handoffId: string,
): CondoHandoffOffer {
  const source = normalizeEmail(sourceHostEmail);
  const now = nowIso();
  let cancelled: CondoHandoffOffer | null = null;

  updateStore((store) => {
    const offers = expireStaleOffers(listHandoffsForHost(store, source), now);
    const index = offers.findIndex((offer) => offer.id === handoffId);
    if (index < 0) throw new Error("handoffNotFound");
    const offer = offers[index];
    if (offer.status !== "pending") throw new Error("handoffNotFound");
    cancelled = { ...offer, status: "cancelled" };
    const next = offers.slice();
    next[index] = cancelled;
    store.condoHandoffs[source] = next;
  });

  if (!cancelled) throw new Error("handoffNotFound");
  return cancelled;
}
