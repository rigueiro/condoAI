import {
  mockAnnualBudgets,
  mockBankAccounts,
  mockCertificates,
  mockCondominiums,
  mockDomainOwners,
  mockExpenses,
  mockExtraordinaryCharges,
  mockExtraordinaryMoraCharges,
  mockExtraordinaryPaymentSpecs,
  mockExtraordinaryQuotas,
  mockServiceCharges,
  mockServiceCredits,
  mockServicePaymentSpecs,
  mockInsurancePolicies,
  mockMaintenanceContracts,
  mockOccurrences,
  mockQuotaPayments,
  mockUnits,
  mockVendors,
  mockEquipment,
} from "@/fixtures/domain";
import type { Organization } from "@/app/[locale]/account/types";
import { UserRole } from "@/app/types";
import type { Portfolio } from "@/lib/portfolio/types";
import {
  emptyLedgerFields,
  formatReceiptNumber,
  nextSequence,
  normalizeLedger,
} from "@/lib/collections/ledger";
import type { CollectionsState } from "@/lib/collections/types";
import type { FinanceState } from "@/lib/finance/types";
import type { ComplianceState } from "@/lib/compliance/types";
import type { OccurrencesState } from "@/lib/occurrences/types";
import type { AssembliesState } from "@/lib/assemblies/types";
import type { OperationsState } from "@/lib/operations/types";
import type { WorksState } from "@/lib/works/types";
import { mockWorksState } from "@/fixtures/works";
import { mockBoardState } from "@/fixtures/board";
import type { BoardState } from "@/lib/board/types";
import type { CondoMembership } from "@/lib/memberships/types";
import { mockAssemblies } from "@/fixtures/assemblies";
import { MEGA8_CONDO_ID, MEGA8_MANDATE_ID } from "@/fixtures/mega8";
import type { AnnouncementsState } from "@/lib/announcements/types";
import type { RequestsState } from "@/lib/requests/types";
import type { OrgTeamMember } from "@/lib/team/types";
import { DEMO_EMAIL, DEFAULT_PASSWORD, isDemoEmail } from "@/lib/auth/constants";
import { roundCurrency } from "@/lib/quota";
import { hashPassword, isPasswordHash, toPasswordHash } from "./password";
import { seedDemoLegalProcesses, demoLegalSeedNeeded } from "./legal-processes";
import { readStore, updateStore, type StoreDocument, type StoredAccount } from "./store";

export const DEMO_ORGANIZATION: Organization = {
  name: "CondoAI Lda.",
  legalName: "CondoAI Sociedade Unipessoal Lda.",
  taxId: "PT509123456",
  email: "billing@condoai.pt",
  phone: "+351 21 000 0000",
  website: "https://condoai.pt",
  addressLine1: "Av. da Liberdade 100, 4º",
  city: "Lisboa",
  postalCode: "1250-145",
  country: "PT",
};

export const PORTAL_DEMO_BOARD_EMAIL = "board@condoai.pt";
export const PORTAL_DEMO_OWNER_EMAIL = "owner@condoai.pt";

/** Manager login seeded on sign-in, including playground sessions. Same password as admin. */
export const PARTNER_MANAGER_EMAIL = "test@condoai.pt";
const PARTNER_MANAGER_NAME = "Test User";

export function buildDemoPortfolio(): Portfolio {
  return {
    organization: { ...DEMO_ORGANIZATION },
    condominiums: mockCondominiums.map((c) => ({ ...c })),
    units: mockUnits.map((u) => ({
      ...u,
      occupancies: u.occupancies.map((o) => ({ ...o })),
    })),
    owners: mockDomainOwners.map((o) => ({
      ...o,
      contacts: { ...o.contacts },
      documents: [...o.documents],
    })),
    onboardingStep: "complete",
  };
}

export function buildDemoCollections(): CollectionsState {
  const anaOpen = mockQuotaPayments.filter(
    (quota) =>
      quota.ownerId === "1" &&
      (quota.status === "overdue" ||
        quota.status === "pending" ||
        quota.status === "partial"),
  );
  const anaDue = roundCurrency(
    anaOpen.reduce((sum, quota) => {
      const paid =
        typeof quota.paidAmount === "number" ? quota.paidAmount : 0;
      return sum + Math.max(0, quota.amount - paid);
    }, 0),
  );
  const inesQuota = mockQuotaPayments.find((quota) => quota.id === "q6");
  const inesPrincipal = inesQuota?.amount ?? 0;
  const inesInstallments = [
    roundCurrency(inesPrincipal / 3),
    roundCurrency(inesPrincipal / 3),
    roundCurrency(inesPrincipal - 2 * roundCurrency(inesPrincipal / 3)),
  ];

  return withDemoExtraordinaryPayments(
    normalizeLedger({
      quotas: mockQuotaPayments.map((q) => ({ ...q })),
      details: {},
      ...emptyLedgerFields(),
      charges: [
        ...mockExtraordinaryCharges(),
        ...mockExtraordinaryMoraCharges(),
        ...mockServiceCharges(),
        ...mockServiceCredits(),
      ].map((charge) => ({ ...charge })),
      certificates:
        anaDue > 0
          ? [
              {
                id: "dc-demo-ana-1",
                ownerId: "1",
                condominiumId: "1",
                issuedAt: "2026-11-20T10:00:00.000Z",
                asOfDate: "2026-11-20",
                year: 2026,
                sequence: 1,
                number: "CD-2026-0001",
                totalDue: anaDue,
              },
            ]
          : [],
      agreements:
        inesPrincipal > 0
          ? [
              {
                id: "agr-demo-ines-1",
                number: "AP-2026-0001",
                ownerId: "5",
                condominiumId: "2",
                createdAt: "2026-11-05T09:00:00.000Z",
                startDate: "2026-11-10",
                status: "active" as const,
                principal: inesPrincipal,
                moraRateAnnual: 4,
                moraAmount: 0,
                total: inesPrincipal,
                installmentCount: 3,
                notes: "Acordo de pagamento — quotas em atraso Torre do Tejo",
                quotaIds: ["q6"],
                moraChargeId: null,
                installments: inesInstallments.map((amount, index) => {
                  const due = new Date(2026, 10 + index, 10); // Nov 2026 + n months
                  const dueDate = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, "0")}-10`;
                  return {
                    id: `agr-demo-ines-1-i${index + 1}`,
                    sequence: index + 1,
                    dueDate,
                    amount,
                    status: "pending" as const,
                    paidAt: null,
                    receiptId: null,
                  };
                }),
                defaultedAt: null,
                completedAt: null,
                cancelledAt: null,
              },
            ]
          : [],
      certificateSeqByYear: anaDue > 0 ? { "2026": 1 } : {},
      agreementSeqByYear: inesPrincipal > 0 ? { "2026": 1 } : {},
    }),
  );
}

/** Aligns the persisted demo with the 2026 quota edge case (paid, overdue, due, upcoming). */
export function withDemoQuotaEdgeCases(
  state: CollectionsState,
): CollectionsState {
  const fixtures = mockQuotaPayments.filter((quota) =>
    quota.id.startsWith("q-c1-"),
  );
  const byId = new Map(fixtures.map((quota) => [quota.id, quota]));
  let changed = false;
  const quotas = state.quotas.map((quota) => {
    const next = byId.get(quota.id);
    if (!next) return quota;
    byId.delete(quota.id);
    if (
      quota.status === next.status &&
      (quota.paymentDate ?? null) === (next.paymentDate ?? null) &&
      quota.amount === next.amount &&
      (quota.paidAmount ?? 0) === (next.paidAmount ?? 0) &&
      Boolean(quota.disputed) === Boolean(next.disputed)
    ) {
      return quota;
    }
    changed = true;
    return { ...quota, ...next };
  });
  for (const missing of byId.values()) {
    quotas.push({ ...missing });
    changed = true;
  }
  const unpaidIds = new Set(
    fixtures.filter((quota) => quota.status !== "paid").map((quota) => quota.id),
  );
  const receipts = state.receipts.filter(
    (receipt) => !receipt.quotaId || !unpaidIds.has(receipt.quotaId),
  );
  if (receipts.length !== state.receipts.length) changed = true;
  if (!changed) return state;
  return normalizeLedger({ ...state, quotas, receipts });
}

/** Backfill extraordinary charges missing from a demo ledger saved before they existed. */
export function withDemoExtraordinaryCharges(
  state: CollectionsState,
): CollectionsState {
  const have = new Set(state.charges.map((charge) => charge.id));
  const missing = [
    ...mockExtraordinaryCharges(),
    ...mockExtraordinaryMoraCharges(),
    ...mockServiceCharges(),
    ...mockServiceCredits(),
  ].filter((charge) => !have.has(charge.id));
  if (missing.length === 0) return state;
  return normalizeLedger({
    ...state,
    charges: [...state.charges, ...missing.map((charge) => ({ ...charge }))],
  });
}

/** Backfill Ana's two paid extraordinary installments when the ledger predates them. */
export function withDemoExtraordinaryPayments(
  state: CollectionsState,
): CollectionsState {
  let receiptSeqByYear = { ...state.receiptSeqByYear };
  const receipts = [...state.receipts];
  let changed = false;
  for (const payment of [
    ...mockExtraordinaryPaymentSpecs(),
    ...mockServicePaymentSpecs(),
  ]) {
    const year = Number(payment.date.slice(0, 4));
    const index = receipts.findIndex((receipt) => receipt.id === payment.id);
    if (index === -1) {
      const issued = nextSequence(receiptSeqByYear, year);
      receiptSeqByYear = issued.seqByYear;
      receipts.push({
        id: payment.id,
        ownerId: payment.ownerId,
        condominiumId: payment.condominiumId,
        kind: "receipt",
        status: "issued",
        date: payment.date,
        amount: payment.amount,
        paymentMethod: "Bank Transfer",
        notes: payment.notes,
        year,
        sequence: issued.sequence,
        number: formatReceiptNumber(year, issued.sequence),
        quotaId: null,
        chargeId: payment.chargeId,
        allocations: [
          {
            id: `alloc-${payment.id}`,
            target: "charge",
            chargeId: payment.chargeId,
            amount: payment.amount,
            label: payment.notes,
          },
        ],
      });
      changed = true;
      continue;
    }
    const current = receipts[index];
    if (
      current.amount === payment.amount &&
      current.date === payment.date &&
      current.notes === payment.notes &&
      current.chargeId === payment.chargeId
    ) {
      continue;
    }
    receipts[index] = {
      ...current,
      date: payment.date,
      amount: payment.amount,
      notes: payment.notes,
      year,
      chargeId: payment.chargeId,
    };
    changed = true;
  }
  if (!changed) return state;
  return { ...state, receipts, receiptSeqByYear };
}

/** Adds demo bank accounts that a saved ledger does not have yet. */
export function withDemoBankAccounts(state: FinanceState): FinanceState {
  const have = new Set(state.accounts.map((account) => account.id));
  const missing = mockBankAccounts.filter((account) => !have.has(account.id));
  if (missing.length === 0) return state;
  return {
    ...state,
    accounts: [...state.accounts, ...missing.map((account) => ({ ...account }))],
  };
}

export function buildDemoFinance(): FinanceState {
  return {
    budgets: mockAnnualBudgets.map((b) => ({
      ...b,
      valuesByCategory: { ...b.valuesByCategory },
    })),
    expenses: mockExpenses.map((e) => ({ ...e })),
    accounts: mockBankAccounts.map((a) => ({ ...a })),
    extraordinaryQuotas: mockExtraordinaryQuotas().map((quota) => ({
      ...quota,
      allocations: quota.allocations.map((row) => ({ ...row })),
    })),
    closedExercises: [],
  };
}

export function buildDemoCompliance(): ComplianceState {
  return {
    policies: mockInsurancePolicies.map((p) => ({ ...p })),
    certificates: mockCertificates.map((c) => ({ ...c })),
    complianceDigestDate: null,
  };
}

export function buildDemoOperations(): OperationsState {
  return {
    vendors: mockVendors.map((v) => ({ ...v })),
    contracts: mockMaintenanceContracts.map((c) => ({ ...c })),
    equipment: mockEquipment.map((e) => ({ ...e })),
  };
}

export function buildDemoWorks(): WorksState {
  return structuredClone(mockWorksState());
}

export function buildDemoBoard(): BoardState {
  return structuredClone(mockBoardState());
}

export function buildDemoOccurrences(): OccurrencesState {
  return {
    occurrences: mockOccurrences.map((o) => ({
      ...o,
      photos: [...o.photos],
      comments: o.comments.map((c) => ({ ...c })),
      history: o.history.map((h) => ({ ...h })),
    })),
  };
}

export function buildDemoRequests(): RequestsState {
  return {
    requests: [
      {
        id: "req-demo-sale-1",
        condominiumId: "1",
        ownerId: "1",
        requesterEmail: PORTAL_DEMO_OWNER_EMAIL,
        requesterName: "Ana Sofia Martins",
        unit: "A-101",
        type: "sale-statement",
        subject: "",
        notes: "Escritura prevista para dezembro.",
        facility: null,
        requestedDate: "2026-12-10",
        endDate: null,
        timeSlot: null,
        status: "completed",
        responseNote:
          "Declaração emitida e enviada por e-mail a 18 de novembro.",
        createdAt: "2026-11-10T09:30:00.000Z",
        updatedAt: "2026-11-18T14:00:00.000Z",
      },
      {
        id: "req-demo-court-1",
        condominiumId: "1",
        ownerId: "1",
        requesterEmail: PORTAL_DEMO_OWNER_EMAIL,
        requesterName: "Ana Sofia Martins",
        unit: "A-101",
        type: "facility-booking",
        subject: "",
        notes: "Reserva do campo para treino familiar.",
        facility: "sports-court",
        requestedDate: "2026-12-06",
        endDate: null,
        timeSlot: "10:00-11:00",
        status: "pending",
        responseNote: null,
        createdAt: "2026-11-28T16:20:00.000Z",
        updatedAt: "2026-11-28T16:20:00.000Z",
      },
    ],
  };
}

export function buildDemoAssemblies(): AssembliesState {
  return {
    assemblies: mockAssemblies.map((assembly) => ({
      ...assembly,
      agenda: assembly.agenda.map((item) => ({ ...item })),
      summons: assembly.summons ? { ...assembly.summons } : null,
      attendance: assembly.attendance.map((row) => ({ ...row })),
      votes: assembly.votes.map((row) => ({
        ...row,
        ballots: { ...row.ballots },
      })),
      minutes: { ...assembly.minutes },
      resolutions: assembly.resolutions.map((row) => ({ ...row })),
    })),
  };
}

export function buildDemoAnnouncements(): AnnouncementsState {
  return {
    announcements: [
      {
        id: "ann-1",
        condominiumId: "1",
        subject: "Manutenção do elevador — 28 de setembro",
        body: "O elevador principal estará fora de serviço no dia 28 de setembro, das 09:00 às 17:00, para inspeção anual. Por favor, utilize o elevador de serviço.",
        audience: "all",
        createdAt: "2025-09-20T10:00:00.000Z",
        sentAt: "2025-09-20T10:00:00.000Z",
        createdBy: DEMO_EMAIL,
        recipientCount: 12,
      },
    ],
  };
}

function portalDemoAccounts(password: string): StoredAccount[] {
  return [
    {
      id: "portal-board",
      email: PORTAL_DEMO_BOARD_EMAIL,
      name: "Carlos Mendes",
      password,
      role: "Board Member",
      roleCode: UserRole.BoardMember,
      avatar: null,
      phone: "+351 910 000 001",
    },
    {
      id: "portal-owner",
      email: PORTAL_DEMO_OWNER_EMAIL,
      name: "Ana Sofia Martins",
      password,
      role: "Resident",
      roleCode: UserRole.Resident,
      avatar: null,
      phone: "+351 912 345 678",
    },
  ];
}

function portalDemoMemberships(
  now: string,
  hostEmail: string = DEMO_EMAIL,
): CondoMembership[] {
  return [
    {
      id: "mem-board-1",
      hostEmail,
      memberEmail: PORTAL_DEMO_BOARD_EMAIL,
      condominiumId: "1",
      role: UserRole.BoardMember,
      ownerId: null,
      displayName: "Carlos Mendes",
      status: "active",
      invitedAt: now,
      activatedAt: now,
    },
    {
      id: "mem-owner-1",
      hostEmail,
      memberEmail: PORTAL_DEMO_OWNER_EMAIL,
      condominiumId: "1",
      role: UserRole.Resident,
      ownerId: "1",
      displayName: "Ana Sofia Martins",
      status: "active",
      invitedAt: now,
      activatedAt: now,
    },
  ];
}

function demoTeamMembers(now: string): OrgTeamMember[] {
  return [
    {
      id: "team-admin",
      memberEmail: "sofia.almeida@condoai.pt",
      displayName: "Sofia Almeida",
      role: "admin",
      status: "active",
      invitedAt: now,
      activatedAt: now,
      lastActiveAt: "2026-05-19T08:42:00Z",
    },
    {
      id: "team-manager",
      memberEmail: "tiago.carvalho@condoai.pt",
      displayName: "Tiago Carvalho",
      role: "manager",
      status: "active",
      invitedAt: now,
      activatedAt: now,
      lastActiveAt: "2026-05-15T14:10:00Z",
    },
    {
      id: "team-staff",
      memberEmail: "marta.lopes@condoai.pt",
      displayName: "Marta Lopes",
      role: "staff",
      status: "invited",
      invitedAt: now,
    },
    {
      id: "team-viewer",
      memberEmail: "andre.pinto@condoai.pt",
      displayName: "André Pinto",
      role: "viewer",
      status: "inactive",
      invitedAt: now,
      activatedAt: now,
      lastActiveAt: "2026-02-02T11:00:00Z",
    },
  ];
}

function seedDemoTeam(store: StoreDocument, hostEmail: string): void {
  const key = hostEmail.trim().toLowerCase();
  const existing = store.orgTeamsByHost[key] ?? [];
  if (existing.length > 1) return;
  const now = new Date().toISOString();
  store.orgTeamsByHost[key] = [...existing, ...demoTeamMembers(now)];
}

function hashedDemoSecret(store: { demoPassword: string }): string {
  const current = store.demoPassword || DEFAULT_PASSWORD;
  if (isPasswordHash(current)) return current;
  const hashed = hashPassword(current);
  store.demoPassword = hashed;
  return hashed;
}

function upsertPortalDemoAccounts(
  store: { accounts: Record<string, StoredAccount>; demoPassword: string },
): void {
  const password = hashedDemoSecret(store);
  for (const account of portalDemoAccounts(password)) {
    const existing = store.accounts[account.email];
    if (!existing) {
      store.accounts[account.email] = account;
      continue;
    }
    if (!isPasswordHash(existing.password)) {
      store.accounts[account.email] = {
        ...existing,
        password: toPasswordHash(existing.password),
      };
    }
  }
}

function portalDemoNeedsWrite(store: {
  accounts: Record<string, StoredAccount>;
  demoPassword: string;
  membershipsByHost: Record<string, unknown[]>;
}): boolean {
  if (!isPasswordHash(store.demoPassword || DEFAULT_PASSWORD)) return true;
  if ((store.membershipsByHost[DEMO_EMAIL] ?? []).length === 0) return true;
  return [PORTAL_DEMO_BOARD_EMAIL, PORTAL_DEMO_OWNER_EMAIL].some((email) => {
    const existing = store.accounts[email];
    return !existing || !isPasswordHash(existing.password);
  });
}

function applyPortalDemoAccounts(store: StoreDocument): void {
  upsertPortalDemoAccounts(store);
  if ((store.membershipsByHost[DEMO_EMAIL] ?? []).length === 0) {
    store.membershipsByHost[DEMO_EMAIL] = portalDemoMemberships(
      new Date().toISOString(),
    );
  }
}

function writeFixtureWorkspace(store: StoreDocument, key: string): Portfolio {
  const portfolio = buildDemoPortfolio();
  store.portfolios[key] = portfolio;
  store.collections[key] = buildDemoCollections();
  store.finance[key] = buildDemoFinance();
  store.compliance[key] = buildDemoCompliance();
  store.occurrences[key] = buildDemoOccurrences();
  store.assemblies[key] = buildDemoAssemblies();
  store.operations[key] = buildDemoOperations();
  store.works[key] = buildDemoWorks();
  store.board[key] = buildDemoBoard();
  store.requests[key] = buildDemoRequests();
  const announcements = buildDemoAnnouncements();
  for (const item of announcements.announcements) {
    item.createdBy = key;
  }
  store.announcements[key] = announcements;
  seedDemoTeam(store, key);
  seedDemoLegalProcesses(store, key);
  return portfolio;
}

function applyPartnerManager(store: StoreDocument): void {
  const key = PARTNER_MANAGER_EMAIL;
  const password = hashedDemoSecret(store);
  const existing = store.accounts[key];
  if (!existing) {
    store.accounts[key] = {
      id: "partner-test",
      email: key,
      name: PARTNER_MANAGER_NAME,
      password,
      role: "Property Manager",
      roleCode: UserRole.PropertyManager,
      avatar: null,
      phone: null,
    };
  } else if (!isPasswordHash(existing.password)) {
    store.accounts[key] = {
      ...existing,
      password: toPasswordHash(existing.password),
    };
  }

  if (store.portfolios[key]?.condominiums?.length) return;

  writeFixtureWorkspace(store, key);
  if ((store.membershipsByHost[key] ?? []).length === 0) {
    store.membershipsByHost[key] = portalDemoMemberships(
      new Date().toISOString(),
      key,
    );
  }
}

/**
 * Seed the partner manager into this store when the login is missing.
 * Leaves an existing workspace untouched so local data is not reset.
 */
export function ensurePartnerManagerAccount(email: string): void {
  const key = email.trim().toLowerCase();
  if (key !== PARTNER_MANAGER_EMAIL) return;
  const store = readStore();
  const account = store.accounts[key];
  const accountReady = Boolean(account && isPasswordHash(account.password));
  const workspaceReady = (store.portfolios[key]?.condominiums?.length ?? 0) > 0;
  if (accountReady && workspaceReady) return;
  updateStore((next) => {
    applyPartnerManager(next);
  });
}

/** Seeds board/owner demo logins + memberships (idempotent). */
export function ensurePortalDemoAccounts(): void {
  if (!portalDemoNeedsWrite(readStore())) return;
  updateStore((store) => {
    applyPortalDemoAccounts(store);
  });
}

/** True when the stored demo portfolio is missing any current fixture condo. */
function demoPortfolioOutOfDate(
  portfolio: Portfolio | undefined,
): boolean {
  if (!portfolio?.condominiums?.length) return true;
  const present = new Set(portfolio.condominiums.map((condo) => condo.id));
  return mockCondominiums.some((condo) => !present.has(condo.id));
}

/** Mega 8 ops spine (assemblies / board / works) lagged behind the condo seed. */
function demoOpsOutOfDate(store: StoreDocument): boolean {
  const assemblies = store.assemblies[DEMO_EMAIL]?.assemblies ?? [];
  if (!assemblies.some((item) => item.condominiumId === MEGA8_CONDO_ID)) {
    return true;
  }
  const mandates = store.board[DEMO_EMAIL]?.mandates ?? [];
  if (!mandates.some((mandate) => mandate.id === MEGA8_MANDATE_ID)) {
    return true;
  }
  const works = store.works[DEMO_EMAIL]?.projects ?? [];
  if (!works.some((project) => project.condominiumId === MEGA8_CONDO_ID)) {
    return true;
  }
  const occurrences = store.occurrences[DEMO_EMAIL]?.occurrences ?? [];
  return !occurrences.some((item) => item.condominiumId === MEGA8_CONDO_ID);
}

/**
 * Seed fixtures when this playground session has no manager workspace yet,
 * or when demo fixtures gained condominiums / Mega 8 ops the store lacks.
 */
export function ensurePlaygroundWorkspace(): void {
  const store = readStore();
  if (
    demoPortfolioOutOfDate(store.portfolios[DEMO_EMAIL]) ||
    demoOpsOutOfDate(store)
  ) {
    restoreDemoWorkspace();
    return;
  }
  if (
    !portalDemoNeedsWrite(store) &&
    !demoLegalSeedNeeded(store, DEMO_EMAIL)
  ) {
    return;
  }
  updateStore((next) => {
    if (portalDemoNeedsWrite(next)) {
      applyPortalDemoAccounts(next);
    }
    seedDemoLegalProcesses(next, DEMO_EMAIL);
  });
}

/** Demo login: seed portal extras, or restore the fixture workspace if it is missing. */
export function ensureDemoWorkspace(email: string): void {
  if (!isDemoEmail(email)) return;
  ensurePlaygroundWorkspace();
}

/**
 * Force-reload fixture workspace for the demo manager only.
 * Leaves other accounts untouched; re-ensures portal demo logins.
 */
export function restoreDemoWorkspace(): Portfolio {
  let portfolio: Portfolio | null = null;
  updateStore((store) => {
    portfolio = writeFixtureWorkspace(store, DEMO_EMAIL);
    applyPortalDemoAccounts(store);
  });
  if (!portfolio) throw new Error("demoWorkspaceMissing");
  return portfolio;
}
