/**
 * Demo scenario catalog (seed → live UI metrics; no page-level KPI mocks).
 *
 * | Condo | Role in demos |
 * |-------|----------------|
 * | 1 Jardins da Amoreira | Mature + messy ledger (Ana): overdue, partial, disputed, extraordinary, mora, certidão, tenant |
 * | 2 Torre do Tejo | High collection rate; Inês overdue → acordo de pagamento |
 * | 3 Vale Verde | Newer / sparse history; vacant fractions |
 * | 4 Metropolitano | Porto mid-portfolio; shop + parking |
 * | 5 Quinta das Lagoas | Townhouse roster built from scratch |
 * | 6 Mega 8 | Large building (51 units), board/assemblies/works spine |
 *
 * Occupancy cases: vacant, tenant, representative, shop/garage/parking.
 * Finance: approved 2026 + draft 2027 budgets on condos 1–2.
 */
import type {
  AnnualBudget,
  BankAccount,
  Certificate,
  Condominium,
  Equipment,
  Expense,
  InsurancePolicy,
  MaintenanceContract,
  Occurrence,
  Owner,
  QuotaPayment,
  Unit,
  Vendor,
} from "@/types";
import { calculateMonthlyQuota, roundCurrency } from "@/lib/quota";
import { collectableBudgetTotal } from "@/lib/finance/budget";
import { daysBetween } from "@/lib/collections/dates";
import { moraAmountFor } from "@/lib/collections/agreement";
import type { AccountCharge } from "@/lib/collections/types";
import {
  allocateExtraordinary,
  groupAllocationsByOwner,
  ownerCountFromAllocations,
} from "@/lib/finance/extraordinary";
import type { ExtraordinaryQuota } from "@/lib/finance/types";
import { DEMO_PDF } from "./demo-files";
import {
  allDensityUnits,
  DEMO_UNIT_COUNTS,
  densityOwnerSeeds,
} from "./portfolio-density";
import {
  buildMega8OwnerSeeds,
  buildMega8Quotas,
  buildMega8Units,
  mega8BankAccount,
  mega8Budget,
  mega8Certificate,
  mega8Condominium,
  mega8Expenses,
  mega8Insurance,
  mega8Occurrences,
  mega8Vendors,
} from "./mega8";

export const mockCondominiums: Condominium[] = [
  {
    id: "1",
    name: "Condomínio Jardins da Amoreira",
    address: {
      street: "Rua da Amoreira 45",
      postalCode: "1250-096",
      parish: "Campo de Ourique",
      municipality: "Lisboa",
    },
    taxId: "509442013",
    deedDate: "2018-03-15",
    propertyRegistryNumber: "CRT-LX-2018-04521",
    numberOfUnits: DEMO_UNIT_COUNTS["1"],
    totalPermillage: 1000,
    commonAreas: ["elevators", "garden", "parking", "gym", "pool"],
    buildingType: "mid-rise",
    status: "active",
    constitutiveTitle: DEMO_PDF,
    internalRegulations: {
      version: "2.1",
      date: "2024-01-10",
      file: DEMO_PDF,
    },
  },
  {
    id: "2",
    name: "Edifício Torre do Tejo",
    address: {
      street: "Avenida Brasília 120",
      postalCode: "1400-038",
      parish: "Belém",
      municipality: "Lisboa",
    },
    taxId: "514887291",
    deedDate: "2020-06-01",
    propertyRegistryNumber: "CRT-LX-2020-11803",
    numberOfUnits: DEMO_UNIT_COUNTS["2"],
    totalPermillage: 1000,
    commonAreas: ["elevators", "parking", "gym", "concierge", "security"],
    buildingType: "high-rise",
    status: "active",
    constitutiveTitle: null,
    internalRegulations: {
      version: "1.4",
      date: "2023-11-22",
      file: null,
    },
  },
  {
    id: "3",
    name: "Residências Vale Verde",
    address: {
      street: "Rua dos Pinheiros 18",
      postalCode: "2750-317",
      parish: "Cascais e Estoril",
      municipality: "Cascais",
    },
    taxId: "507331648",
    deedDate: "2015-09-20",
    propertyRegistryNumber: "CRT-CSC-2015-00914",
    numberOfUnits: DEMO_UNIT_COUNTS["3"],
    totalPermillage: 1000,
    commonAreas: ["parking", "garden", "playground"],
    buildingType: "low-rise",
    status: "active",
    constitutiveTitle: null,
    internalRegulations: {
      version: "1.0",
      date: "2015-10-01",
      file: null,
    },
  },
  {
    id: "4",
    name: "Edifício Metropolitano",
    address: {
      street: "Avenida dos Aliados 210",
      postalCode: "4000-065",
      parish: "Cedofeita, Santo Ildefonso, Sé, Miragaia, São Nicolau e Vitória",
      municipality: "Porto",
    },
    taxId: "516203774",
    deedDate: "2022-02-14",
    propertyRegistryNumber: "CRT-PRT-2022-03301",
    numberOfUnits: DEMO_UNIT_COUNTS["4"],
    totalPermillage: 1000,
    commonAreas: [
      "elevators",
      "parking",
      "gym",
      "concierge",
      "rooftop",
      "security",
    ],
    buildingType: "high-rise",
    status: "active",
    constitutiveTitle: null,
    internalRegulations: {
      version: "1.2",
      date: "2024-03-05",
      file: null,
    },
  },
  {
    id: "5",
    name: "Quinta das Lagoas",
    address: {
      street: "Estrada da Circunvalação 88",
      postalCode: "4460-281",
      parish: "Senhora da Hora",
      municipality: "Matosinhos",
    },
    taxId: "508119356",
    deedDate: "2017-05-08",
    propertyRegistryNumber: "CRT-MTS-2017-07255",
    numberOfUnits: DEMO_UNIT_COUNTS["5"],
    totalPermillage: 1000,
    commonAreas: ["parking", "garden", "security", "lake-access"],
    buildingType: "townhouse",
    status: "active",
    constitutiveTitle: null,
    internalRegulations: {
      version: "1.1",
      date: "2022-06-18",
      file: null,
    },
  },
  mega8Condominium,
];

/** Seed units for owners currently shown in the UI (permillage sums toward 1000 per condo). */
export const mockUnits: Unit[] = [
  // Condo 1 — Jardins da Amoreira
  {
    id: "u1",
    condominiumId: "1",
    label: "A-101",
    floor: "1",
    permillage: 28,
    type: "apartment",
    areaSqm: 95,
    occupancies: [
      { ownerId: "1", role: "owner" },
      { ownerId: "7", role: "tenant" },
    ],
  },
  {
    id: "u1g",
    condominiumId: "1",
    label: "G-01",
    floor: "-1",
    permillage: 8,
    type: "garage",
    areaSqm: 18,
    occupancies: [{ ownerId: "1", role: "owner" }],
  },
  {
    id: "u3",
    condominiumId: "1",
    label: "C-302",
    floor: "3",
    permillage: 22,
    type: "apartment",
    areaSqm: 78,
    occupancies: [{ ownerId: "3", role: "owner" }],
  },
  {
    id: "u6",
    condominiumId: "1",
    label: "B-101",
    floor: "1",
    permillage: 25,
    type: "apartment",
    areaSqm: 88,
    occupancies: [{ ownerId: "6", role: "owner" }],
  },
  // Condo 2 — Torre do Tejo
  {
    id: "u2",
    condominiumId: "2",
    label: "B-205",
    floor: "2",
    permillage: 18,
    type: "apartment",
    areaSqm: 110,
    occupancies: [{ ownerId: "2", role: "owner" }],
  },
  {
    id: "u5",
    condominiumId: "2",
    label: "A-205",
    floor: "2",
    permillage: 20,
    type: "apartment",
    areaSqm: 120,
    occupancies: [{ ownerId: "5", role: "owner" }],
  },
  // Condo 3 — Vale Verde
  {
    id: "u7",
    condominiumId: "3",
    label: "1C",
    floor: "1",
    permillage: 45,
    type: "apartment",
    areaSqm: 130,
    occupancies: [],
  },
  // Condo 4 — Edifício Metropolitano
  {
    id: "u4",
    condominiumId: "4",
    label: "D-150",
    floor: "15",
    permillage: 12,
    type: "apartment",
    areaSqm: 145,
    occupancies: [{ ownerId: "4", role: "owner" }],
  },
  ...allDensityUnits(),
  ...buildMega8Units(),
];

export const mockAnnualBudgets: AnnualBudget[] = [
  {
    id: "b1",
    condominiumId: "1",
    year: 2026,
    valuesByCategory: {
      cleaning: 18_000,
      electricity: 14_400,
      insurance: 9_600,
      maintenance: 24_000,
    },
    reserveFund: 12_000,
    status: "approved",
  },
  {
    id: "b2",
    condominiumId: "2",
    year: 2026,
    valuesByCategory: {
      cleaning: 28_800,
      electricity: 21_600,
      insurance: 14_400,
      maintenance: 36_000,
      concierge: 24_000,
    },
    reserveFund: 19_200,
    status: "approved",
  },
  {
    id: "b3",
    condominiumId: "3",
    year: 2026,
    valuesByCategory: {
      cleaning: 7_200,
      electricity: 4_800,
      insurance: 3_600,
      maintenance: 9_600,
      garden: 4_800,
    },
    reserveFund: 3_600,
    status: "approved",
  },
  {
    id: "b4",
    condominiumId: "4",
    year: 2026,
    valuesByCategory: {
      cleaning: 36_000,
      electricity: 28_800,
      insurance: 19_200,
      maintenance: 48_000,
      concierge: 36_000,
    },
    reserveFund: 28_800,
    status: "approved",
  },
  {
    id: "b5",
    condominiumId: "5",
    year: 2026,
    valuesByCategory: {
      cleaning: 10_800,
      electricity: 7_200,
      insurance: 6_000,
      maintenance: 14_400,
    },
    reserveFund: 7_200,
    status: "approved",
  },
  {
    id: "b6",
    condominiumId: "1",
    year: 2027,
    valuesByCategory: {
      cleaning: 19_200,
      electricity: 15_600,
      insurance: 10_200,
      maintenance: 26_400,
    },
    reserveFund: 13_200,
    status: "draft",
  },
  {
    id: "b7",
    condominiumId: "2",
    year: 2027,
    valuesByCategory: {
      cleaning: 30_000,
      electricity: 22_800,
      insurance: 15_000,
      maintenance: 38_400,
      concierge: 25_200,
    },
    reserveFund: 20_400,
    status: "draft",
  },
  mega8Budget,
];

/** Approved budgets for a calendar year (quota calc / condo stats). */
export function approvedBudgetsForYear(year = 2026): AnnualBudget[] {
  return mockAnnualBudgets.filter(
    (b) => b.status === "approved" && b.year === year,
  );
}

const annualTotalByCondoId = new Map(
  approvedBudgetsForYear().map((b) => [b.condominiumId, collectableBudgetTotal(b)]),
);

function monthlyQuotaForUnit(unit: Unit): number {
  return calculateMonthlyQuota(
    annualTotalByCondoId.get(unit.condominiumId) ?? 0,
    unit.permillage,
  );
}

type OwnerSeed = Omit<Owner, "monthlyQuota">;

const ownerSeeds: OwnerSeed[] = [
  {
    id: "1",
    fullName: "Ana Sofia Martins",
    contacts: {
      phone: "+351 912 345 678",
      email: "ana.martins@email.pt",
      mailingAddress: null,
    },
    taxId: "234567890",
    documents: [],
    entryDate: "2023-03-15",
    exitDate: null,
  },
  {
    id: "2",
    fullName: "João Pedro Fernandes",
    contacts: {
      phone: "+351 923 456 789",
      email: "joao.fernandes@email.pt",
      mailingAddress: null,
    },
    taxId: "198765432",
    documents: [],
    entryDate: "2022-08-20",
    exitDate: null,
  },
  {
    id: "3",
    fullName: "Maria Clara Rodrigues",
    contacts: {
      phone: "+351 934 567 890",
      email: "maria.rodrigues@email.pt",
      mailingAddress: "Av. da República 100, 1050-191 Lisboa",
    },
    taxId: "267891234",
    documents: [],
    entryDate: "2023-11-10",
    exitDate: null,
  },
  {
    id: "4",
    fullName: "Carlos Manuel Sousa",
    contacts: {
      phone: "+351 945 678 901",
      email: "carlos.sousa@email.pt",
      mailingAddress: null,
    },
    taxId: "145678901",
    documents: [],
    entryDate: "2022-05-12",
    exitDate: null,
  },
  {
    id: "5",
    fullName: "Inês Beatriz Costa",
    contacts: {
      phone: "+351 956 789 012",
      email: "ines.costa@email.pt",
      mailingAddress: null,
    },
    taxId: "278901234",
    documents: [],
    entryDate: "2023-07-08",
    exitDate: null,
  },
  {
    id: "6",
    fullName: "Ricardo Jorge Almeida",
    contacts: {
      phone: "+351 967 890 123",
      email: "ricardo.almeida@email.pt",
      mailingAddress: null,
    },
    taxId: "156789012",
    documents: [],
    entryDate: "2022-12-01",
    exitDate: null,
  },
  {
    id: "7",
    fullName: "Pedro Nuno Lopes",
    contacts: {
      phone: "+351 918 234 567",
      email: "pedro.lopes@email.pt",
      mailingAddress: null,
    },
    taxId: "289012345",
    documents: [],
    entryDate: "2025-09-01",
    exitDate: null,
  },
  ...densityOwnerSeeds,
  ...buildMega8OwnerSeeds(),
];

function monthlyQuotaForOwner(ownerId: string): number {
  return mockUnits
    .filter((unit) =>
      (unit.occupancies ?? []).some(
        (item) => item.ownerId === ownerId && item.role === "owner",
      ),
    )
    .reduce((sum, unit) => sum + monthlyQuotaForUnit(unit), 0);
}

export const mockDomainOwners: Owner[] = ownerSeeds.map((seed) => ({
  ...seed,
  monthlyQuota: monthlyQuotaForOwner(seed.id),
}));

const otherQuotaPayments: QuotaPayment[] = [
  {
    id: "q2",
    ownerId: "1",
    monthYear: "2025-12",
    amount: mockDomainOwners[0].monthlyQuota,
    status: "paid",
    paymentDate: "2025-12-15",
  },
  {
    id: "q3",
    ownerId: "2",
    monthYear: "2026-02",
    amount: mockDomainOwners[1].monthlyQuota,
    status: "paid",
    paymentDate: "2026-02-01",
  },
  {
    id: "q5",
    ownerId: "4",
    monthYear: "2026-02",
    amount: mockDomainOwners[3].monthlyQuota,
    status: "paid",
    paymentDate: "2026-02-05",
  },
  {
    id: "q6",
    ownerId: "5",
    monthYear: "2025-12",
    amount: mockDomainOwners[4].monthlyQuota,
    status: "overdue",
    paymentDate: null,
  },
  {
    id: "q8",
    ownerId: "2",
    monthYear: "2026-01",
    amount: mockDomainOwners[1].monthlyQuota,
    status: "paid",
    paymentDate: "2026-01-14",
  },
  {
    id: "q9",
    ownerId: "4",
    monthYear: "2026-01",
    amount: mockDomainOwners[3].monthlyQuota,
    status: "paid",
    paymentDate: "2026-01-12",
  },
];

/**
 * Jardins da Amoreira, 2026.
 * Ana Sofia Martins (owner@condoai.pt, owner 1) is the messy account:
 * she pays most months, skips August, pays September anyway, leaves October
 * overdue (disputed), pays only part of November, and December is issued.
 * She has also paid part of the roof extraordinary quota, a key copy, and
 * not the hall booking; a hall deposit was refunded. Core billed owners 3/6
 * are paid through November. Density fillers on condo 1 carry Oct–Nov
 * arrears (every other owner) so the building reads as collection-late.
 */
function jardinsDaAmoreiraQuotas(): QuotaPayment[] {
  const owners = [
    {
      id: "1",
      index: 0,
      lastMonth: 12,
      overdue: new Set(["2026-08", "2026-10"]),
      pending: new Set(["2026-12"]),
      partial: new Set(["2026-11"]),
      disputed: new Set(["2026-10"]),
    },
    {
      id: "3",
      index: 2,
      lastMonth: 11,
      overdue: new Set<string>(),
      pending: new Set<string>(),
      partial: new Set<string>(),
      disputed: new Set<string>(),
    },
    {
      id: "6",
      index: 5,
      lastMonth: 11,
      overdue: new Set<string>(),
      pending: new Set<string>(),
      partial: new Set<string>(),
      disputed: new Set<string>(),
    },
  ];
  const rows: QuotaPayment[] = [];
  for (const owner of owners) {
    const amount = mockDomainOwners[owner.index].monthlyQuota;
    for (let month = 1; month <= owner.lastMonth; month += 1) {
      const monthYear = `2026-${String(month).padStart(2, "0")}`;
      const status = owner.overdue.has(monthYear)
        ? ("overdue" as const)
        : owner.partial.has(monthYear)
          ? ("partial" as const)
          : owner.pending.has(monthYear)
            ? ("pending" as const)
            : ("paid" as const);
      const paidAmount =
        status === "partial" ? roundCurrency(amount * 0.4) : undefined;
      rows.push({
        id: `q-c1-${owner.id}-${monthYear}`,
        ownerId: owner.id,
        monthYear,
        amount,
        status,
        paymentDate:
          status === "paid" || status === "partial" ? `${monthYear}-05` : null,
        ...(paidAmount != null ? { paidAmount } : {}),
        ...(owner.disputed.has(monthYear) ? { disputed: true } : {}),
      });
    }
  }
  return rows;
}

/** Paid (or lightly overdue) history for density owners on condos 1–5. */
function densityOwnerQuotas(): QuotaPayment[] {
  const ownerIds = new Set(densityOwnerSeeds.map((owner) => owner.id));
  const rows: QuotaPayment[] = [];
  for (const owner of mockDomainOwners) {
    if (!ownerIds.has(owner.id) || owner.monthlyQuota <= 0) continue;
    const condoIds = new Set(
      mockUnits
        .filter((unit) =>
          (unit.occupancies ?? []).some(
            (item) => item.ownerId === owner.id && item.role === "owner",
          ),
        )
        .map((unit) => unit.condominiumId),
    );
    // Condo 3 = sparse (only two months). Others = Jul–Nov paid, Dec pending.
    // Jardins (condo 1): every other density owner is overdue for Oct–Nov so
    // the building stays behind on collection for the portal exercise reading
    // (Ana alone is too small against the filler roster).
    const sparse = condoIds.has("3") && !condoIds.has("1") && !condoIds.has("2");
    const jardinsArrears =
      condoIds.has("1") && Number(owner.id) % 2 === 0;
    const months = sparse
      ? ["2026-11", "2026-12"]
      : ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"];
    for (const monthYear of months) {
      const isDecember = monthYear === "2026-12";
      const isSparsePending = sparse && monthYear === "2026-12";
      const isJardinsOverdue =
        jardinsArrears &&
        (monthYear === "2026-10" || monthYear === "2026-11");
      const status = isDecember || isSparsePending
        ? ("pending" as const)
        : isJardinsOverdue
          ? ("overdue" as const)
          : ("paid" as const);
      rows.push({
        id: `q-den-${owner.id}-${monthYear}`,
        ownerId: owner.id,
        monthYear,
        amount: owner.monthlyQuota,
        status,
        paymentDate: status === "paid" ? `${monthYear}-08` : null,
      });
    }
  }
  return rows;
}

export const mockQuotaPayments: QuotaPayment[] = [
  ...otherQuotaPayments,
  ...jardinsDaAmoreiraQuotas(),
  ...densityOwnerQuotas(),
  ...buildMega8Quotas(mockDomainOwners),
];

/** Demo compliance spine — renewals + document history for the PT trust story. */
export const mockInsurancePolicies: InsurancePolicy[] = [
  {
    id: "ins1",
    condominiumId: "1",
    insurer: "Fidelidade",
    number: "AP-2024-88102",
    coverages: ["fire", "water-damage", "civil-liability"],
    insuredCapital: 4_200_000,
    annualPremium: 9_600,
    renewalDate: "2026-08-28",
    file: null,
  },
  {
    id: "ins2",
    condominiumId: "2",
    insurer: "Allianz",
    number: "MC-778421",
    coverages: ["fire", "water-damage", "earthquake"],
    insuredCapital: 8_500_000,
    annualPremium: 14_400,
    renewalDate: "2026-09-15",
    file: null,
  },
  {
    id: "ins3",
    condominiumId: "3",
    insurer: "Tranquilidade",
    number: "CS-45012",
    coverages: ["fire", "water-damage"],
    insuredCapital: 1_800_000,
    annualPremium: 3_600,
    renewalDate: "2026-11-01",
    file: null,
  },
  {
    id: "ins4",
    condominiumId: "4",
    insurer: "Fidelidade",
    number: "AP-2025-12044",
    coverages: ["fire", "water-damage", "civil-liability", "glass"],
    insuredCapital: 12_000_000,
    annualPremium: 19_200,
    renewalDate: "2026-07-20",
    file: null,
  },
  {
    id: "ins5",
    condominiumId: "5",
    insurer: "Zurich",
    number: "ZH-99210",
    coverages: ["fire", "water-damage"],
    insuredCapital: 2_400_000,
    annualPremium: 6_000,
    renewalDate: "2027-02-10",
    file: null,
  },
  mega8Insurance,
];

export const mockCertificates: Certificate[] = [
  {
    id: "cert1",
    condominiumId: "1",
    type: "energy",
    validity: "2026-09-01",
    file: DEMO_PDF,
  },
  {
    id: "cert2",
    condominiumId: "1",
    type: "technical-inspection",
    validity: "2027-03-15",
    file: null,
  },
  {
    id: "cert3",
    condominiumId: "2",
    type: "usage-license",
    validity: "2026-06-30",
    file: null,
  },
  {
    id: "cert4",
    condominiumId: "3",
    type: "energy",
    validity: "2025-12-01",
    file: null,
  },
  {
    id: "cert5",
    condominiumId: "4",
    type: "technical-inspection",
    validity: "2026-08-18",
    file: null,
  },
  {
    id: "cert6",
    condominiumId: "5",
    type: "usage-license",
    validity: "2028-01-20",
    file: null,
  },
  mega8Certificate,
];

/**
 * Demo condo finance — expenses + bank; budgets above feed quotas and /finance.
 * Jardins da Amoreira keeps the operating account, a reserve fund account, and
 * a works account justified by the roof project. The other buildings only have
 * an operating account until a reserve or a named account is opened.
 */
export const mockBankAccounts: BankAccount[] = [
  {
    id: "ba1",
    condominiumId: "1",
    bank: "Millennium BCP",
    iban: "PT50 0033 0000 4550 1234 5678 9",
    currentBalance: 48_320,
    purpose: "current",
    purposeLabel: null,
  },
  {
    id: "ba1-reserve",
    condominiumId: "1",
    bank: "Millennium BCP",
    iban: "PT50 0033 0000 4550 1234 5701 2",
    currentBalance: 24_800,
    purpose: "reserve",
    purposeLabel: null,
  },
  {
    id: "ba1-works",
    condominiumId: "1",
    bank: "Millennium BCP",
    iban: "PT50 0033 0000 4550 1234 5702 5",
    currentBalance: 9_400,
    purpose: "other",
    purposeLabel: "Obra de impermeabilização da cobertura",
  },
  {
    id: "ba2",
    condominiumId: "2",
    bank: "CGD",
    iban: "PT50 0035 0651 0000 9876 5432 1",
    currentBalance: 72_150,
    purpose: "current",
    purposeLabel: null,
  },
  {
    id: "ba3",
    condominiumId: "3",
    bank: "Novo Banco",
    iban: "PT50 0007 0000 1234 5678 9012 3",
    currentBalance: 18_940,
    purpose: "current",
    purposeLabel: null,
  },
  {
    id: "ba4",
    condominiumId: "4",
    bank: "Santander",
    iban: "PT50 0018 0003 4567 8901 2345 6",
    currentBalance: 95_600,
    purpose: "current",
    purposeLabel: null,
  },
  {
    id: "ba5",
    condominiumId: "5",
    bank: "ActivoBank",
    iban: "PT50 0023 0000 1111 2222 3333 4",
    currentBalance: 12_480,
    purpose: "current",
    purposeLabel: null,
  },
  mega8BankAccount,
];

export const mockExpenses: Expense[] = [
  {
    id: "ex1",
    condominiumId: "1",
    date: "2026-11-01",
    amount: 16_500,
    category: "cleaning",
    supplier: "Limpeza Amoreira Lda.",
    vendorId: "vendor-2",
    invoice: DEMO_PDF,
  },
  {
    id: "ex2",
    condominiumId: "1",
    date: "2026-11-01",
    amount: 12_100,
    category: "electricity",
    supplier: "EDP Comercial",
    vendorId: null,
    invoice: null,
  },
  {
    id: "ex3",
    condominiumId: "1",
    date: "2026-11-01",
    amount: 19_800,
    category: "maintenance",
    supplier: "Elevadores Lisboa",
    vendorId: "vendor-1",
    invoice: null,
  },
  {
    id: "ex9",
    condominiumId: "1",
    date: "2026-01-15",
    amount: 9_600,
    category: "insurance",
    supplier: "Fidelidade",
    vendorId: null,
    invoice: null,
  },
  {
    id: "ex4",
    condominiumId: "2",
    date: "2026-07-02",
    amount: 2_100,
    category: "cleaning",
    supplier: "CleanPro Belém",
    vendorId: "vendor-3",
    invoice: null,
  },
  {
    id: "ex5",
    condominiumId: "2",
    date: "2026-07-18",
    amount: 1_800,
    category: "concierge",
    supplier: "Segurança Torre",
    vendorId: null,
    invoice: null,
  },
  {
    id: "ex6",
    condominiumId: "3",
    date: "2026-05-30",
    amount: 620,
    category: "garden",
    supplier: "Jardins Cascais",
    vendorId: null,
    invoice: null,
  },
  {
    id: "ex7",
    condominiumId: "4",
    date: "2026-07-10",
    amount: 3_200,
    category: "maintenance",
    supplier: "Fachadas Norte",
    vendorId: null,
    invoice: null,
  },
  {
    id: "ex8",
    condominiumId: "5",
    date: "2026-06-14",
    amount: 480,
    category: "insurance",
    supplier: "Zurich",
    vendorId: null,
    invoice: null,
  },
  ...mega8Expenses,
];

/** Quota extraordinária da cobertura, ligada à obra em curso de Jardins da Amoreira. */
export function mockExtraordinaryQuotas(): ExtraordinaryQuota[] {
  const totalAmount = 18_600;
  const allocations = allocateExtraordinary(mockUnits, "1", totalAmount);
  return [
    {
      id: "xq-roof-1",
      condominiumId: "1",
      date: "2026-06-15",
      dueDate: "2026-07-31",
      description: "Impermeabilização da cobertura",
      totalAmount,
      ownerCount: ownerCountFromAllocations(allocations),
      issuedAt: "2026-06-15T10:00:00.000Z",
      allocations,
    },
  ];
}

const EXTRAORDINARY_MORA_RATE = 4;
const EXTRAORDINARY_MORA_AS_OF = "2026-11-30";

/**
 * Uneven partial payments of Ana's roof quota. The first lands before the
 * due date; the second is late and does not clear the balance.
 */
export function mockExtraordinaryPaymentSpecs(): {
  id: string;
  ownerId: string;
  condominiumId: string;
  chargeId: string;
  date: string;
  amount: number;
  notes: string;
}[] {
  const charge = mockExtraordinaryCharges().find(
    (item) => item.id === "chg-xq-roof-1-1",
  );
  if (!charge) return [];
  // Leave ~30% open so mora still applies after the late second payment.
  const first = roundCurrency(charge.amount * 0.4);
  const second = roundCurrency(charge.amount * 0.3);
  return [
    {
      id: "rcpt-xq-roof-1-1",
      ownerId: charge.ownerId,
      condominiumId: charge.condominiumId,
      chargeId: charge.id,
      date: "2026-07-20",
      amount: first,
      notes: "Pagamento parcial — impermeabilização da cobertura",
    },
    {
      id: "rcpt-xq-roof-1-2",
      ownerId: charge.ownerId,
      condominiumId: charge.condominiumId,
      chargeId: charge.id,
      date: "2026-10-15",
      amount: second,
      notes: "Segundo pagamento parcial — impermeabilização da cobertura",
    },
  ];
}

/** Mora on the unpaid roof quota, split at the late partial payment. */
export function mockExtraordinaryMoraCharges(): AccountCharge[] {
  const charge = mockExtraordinaryCharges().find(
    (item) => item.id === "chg-xq-roof-1-1",
  );
  const [first, second] = mockExtraordinaryPaymentSpecs();
  if (!charge || !first || !second) return [];

  const afterFirst = roundCurrency(charge.amount - first.amount);
  const afterSecond = roundCurrency(afterFirst - second.amount);
  const dueNextDay = "2026-08-01";
  const mora = roundCurrency(
    moraAmountFor(
      afterFirst,
      EXTRAORDINARY_MORA_RATE,
      daysBetween(dueNextDay, second.date),
    ) +
      moraAmountFor(
        afterSecond,
        EXTRAORDINARY_MORA_RATE,
        daysBetween(second.date, EXTRAORDINARY_MORA_AS_OF),
      ),
  );
  if (mora <= 0) return [];
  return [
    {
      id: "chg-xq-roof-1-1-mora",
      ownerId: charge.ownerId,
      condominiumId: charge.condominiumId,
      date: EXTRAORDINARY_MORA_AS_OF,
      kind: "mora",
      description: "Mora da quota extraordinária — impermeabilização da cobertura",
      amount: mora,
    },
  ];
}

/** One-off services on Ana's account: a key copy she paid, and a hall booking she has not. */
export function mockServiceCharges(): AccountCharge[] {
  return [
    {
      id: "chg-key-1",
      ownerId: "1",
      condominiumId: "1",
      date: "2026-03-02",
      kind: "charge",
      description: "Cópia de chave da porta principal",
      amount: 25,
    },
    {
      id: "chg-hall-1",
      ownerId: "1",
      condominiumId: "1",
      date: "2026-09-14",
      kind: "charge",
      description: "Reserva do salão de condomínio",
      amount: 40,
    },
  ];
}

export function mockServicePaymentSpecs(): {
  id: string;
  ownerId: string;
  condominiumId: string;
  chargeId: string;
  date: string;
  amount: number;
  notes: string;
}[] {
  return [
    {
      id: "rcpt-key-1",
      ownerId: "1",
      condominiumId: "1",
      chargeId: "chg-key-1",
      date: "2026-03-05",
      amount: 25,
      notes: "Cópia de chave da porta principal",
    },
  ];
}

/** Refund that is not tied to a single open charge. */
export function mockServiceCredits(): AccountCharge[] {
  return [
    {
      id: "chg-deposit-1",
      ownerId: "1",
      condominiumId: "1",
      date: "2026-04-02",
      kind: "credit",
      description: "Devolução da caução do salão",
      amount: 20,
    },
  ];
}

/** Owner-account charges for the issued extraordinary quotas (same split as issuance). */
export function mockExtraordinaryCharges(): AccountCharge[] {
  return mockExtraordinaryQuotas().flatMap((quota) =>
    groupAllocationsByOwner(quota.allocations).map(({ ownerId, amount }) => ({
      id: `chg-${quota.id}-${ownerId}`,
      ownerId,
      condominiumId: quota.condominiumId,
      date: quota.date,
      kind: "extraordinary" as const,
      description: quota.description,
      amount,
    })),
  );
}

export const mockOccurrences: Occurrence[] = [
  {
    id: "1",
    condominiumId: "1",
    ownerId: "1",
    title: "Infiltração no teto da casa de banho",
    description:
      "Pingas de água a cair do teto da casa de banho do 2.º andar, provavelmente vindas da fração de cima.",
    category: "LEAK_WATER_DAMAGE",
    unit: "A-101",
    dateTime: "2025-09-12",
    status: "InProgress",
    priority: "HIGH",
    vendorId: null,
    assignedTo: "Canalizações Lisboa",
    photos: [],
    comments: [
      {
        id: "c1",
        author: "Ana Sofia Martins",
        message: "Piorou desde ontem, peço que enviem alguém o mais depressa possível.",
        createdAt: "2025-09-12",
      },
      {
        id: "c2",
        author: "Gestor",
        message: "Canalizador agendado para amanhã de manhã.",
        createdAt: "2025-09-13",
      },
    ],
    history: [
      { action: "reported", date: "2025-09-12", author: "Ana Sofia Martins" },
      { action: "assigned", date: "2025-09-13", author: "Gestor" },
    ],
  },
  {
    id: "2",
    condominiumId: "2",
    ownerId: "2",
    title: "Elevador fora de serviço",
    description:
      "Elevador principal parado no rés-do-chão e sem resposta aos chamamentos.",
    category: "ELEVATOR",
    unit: "Átrio",
    dateTime: "2025-09-20",
    status: "Open",
    priority: "URGENT",
    vendorId: null,
    assignedTo: null,
    photos: [],
    comments: [],
    history: [
      { action: "reported", date: "2025-09-20", author: "João Pedro Fernandes" },
    ],
  },
  {
    id: "3",
    condominiumId: "1",
    ownerId: "6",
    title: "Música alta depois da meia-noite",
    description:
      "Queixas repetidas de ruído da fração C-302, que toca música alta tarde à noite.",
    category: "NOISE",
    unit: "C-302",
    dateTime: "2025-09-18",
    status: "Acknowledged",
    priority: "MEDIUM",
    vendorId: null,
    assignedTo: "Equipa do edifício",
    photos: [],
    comments: [],
    history: [
      { action: "reported", date: "2025-09-18", author: "Ricardo Jorge Almeida" },
    ],
  },
  {
    id: "4",
    condominiumId: "4",
    ownerId: "4",
    title: "Carro estacionado em lugar reservado",
    description:
      "Um veículo não identificado estaciona repetidamente no lugar atribuído à fração D-150.",
    category: "PARKING",
    unit: "D-150",
    dateTime: "2025-09-15",
    status: "WaitingForResident",
    priority: "LOW",
    vendorId: null,
    assignedTo: "Segurança",
    photos: [],
    comments: [],
    history: [
      { action: "reported", date: "2025-09-15", author: "Carlos Manuel Sousa" },
    ],
  },
  {
    id: "5",
    condominiumId: "3",
    ownerId: null,
    title: "Luz avariada na garagem",
    description:
      "Várias luzes da garagem subterrânea estão apagadas, tornando-a insegura à noite.",
    category: "COMMON_AREA",
    unit: "Garagem",
    dateTime: "2025-09-10",
    status: "Scheduled",
    priority: "MEDIUM",
    vendorId: null,
    assignedTo: "Eletricista",
    photos: [],
    comments: [],
    history: [{ action: "reported", date: "2025-09-10", author: "Colaborador" }],
  },
  {
    id: "6",
    condominiumId: "5",
    ownerId: null,
    title: "Portão da entrada não tranca",
    description:
      "O portão pedonal principal não tranca bem, deixando o edifício acessível.",
    category: "SECURITY",
    unit: "Entrada",
    dateTime: "2025-09-08",
    status: "Resolved",
    priority: "HIGH",
    vendorId: null,
    assignedTo: "Serralheiro",
    photos: [],
    comments: [],
    history: [
      { action: "reported", date: "2025-09-08", author: "Colaborador" },
      { action: "resolved", date: "2025-09-09", author: "Serralheiro" },
    ],
  },
  {
    id: "7",
    condominiumId: "2",
    ownerId: "5",
    title: "Lixo deixado no corredor",
    description:
      "Sacos do lixo deixados repetidamente no corredor do 2.º andar, junto à fração A-205.",
    category: "CLEANLINESS",
    unit: "A-205",
    dateTime: "2025-08-30",
    status: "Closed",
    priority: "LOW",
    vendorId: null,
    assignedTo: "Equipa do edifício",
    photos: [],
    comments: [],
    history: [
      { action: "reported", date: "2025-08-30", author: "Inês Beatriz Costa" },
      { action: "closed", date: "2025-09-05", author: "Gestor" },
    ],
  },
  {
    id: "8",
    condominiumId: "4",
    ownerId: "4",
    title: "Cão solto nas zonas comuns",
    description:
      "O cão de um residente anda frequentemente à solta no jardim comum, contra o regulamento.",
    category: "PET",
    unit: "D-150",
    dateTime: "2025-09-22",
    status: "Open",
    priority: "LOW",
    vendorId: null,
    assignedTo: null,
    photos: [],
    comments: [],
    history: [
      { action: "reported", date: "2025-09-22", author: "Carlos Manuel Sousa" },
    ],
  },
  ...mega8Occurrences,
];

/** Demo operations spine — vendors linked to maintenance contracts and equipment. */
export const mockVendors: Vendor[] = [
  {
    id: "vendor-1",
    condominiumId: "1",
    name: "Elevadores Lisboa",
    nif: "509112233",
    email: "contratos@elevadoreslisboa.pt",
    phone: "+351 21 340 1100",
    services: "elevadores",
    notes: "Inspeção mensal e assistência urgente.",
  },
  {
    id: "vendor-2",
    condominiumId: "1",
    name: "Limpeza Amoreira Lda.",
    nif: "508445566",
    email: "geral@limpezaamoreira.pt",
    phone: "+351 21 390 2200",
    services: "limpeza",
    notes: "Zonas comuns em dias úteis.",
  },
  {
    id: "vendor-4",
    condominiumId: "1",
    name: "Obras Amoreira Lda.",
    nif: "510667788",
    email: "orcamentos@obrasamoreira.pt",
    phone: "+351 21 394 4400",
    services: "fachada, telhado, obras gerais",
    notes: "Concorre nos orçamentos de obras de capital.",
  },
  {
    id: "vendor-3",
    condominiumId: "2",
    name: "CleanPro Belém",
    nif: "514778899",
    email: "ops@cleanprobelem.pt",
    phone: "+351 21 361 3300",
    services: "limpeza, jardins",
    notes: "",
  },
  ...mega8Vendors,
];

export const mockMaintenanceContracts: MaintenanceContract[] = [
  {
    id: "contract-1",
    condominiumId: "1",
    vendorId: "vendor-1",
    service: "Manutenção de elevadores",
    monthlyValue: 420,
    startDate: "2024-01-01",
    endDate: "2026-12-31",
    document: DEMO_PDF,
  },
  {
    id: "contract-2",
    condominiumId: "1",
    vendorId: "vendor-2",
    service: "Limpeza das zonas comuns",
    monthlyValue: 890,
    startDate: "2025-03-01",
    endDate: "2026-02-28",
    document: null,
  },
  {
    id: "contract-3",
    condominiumId: "2",
    vendorId: "vendor-3",
    service: "Limpeza e jardins",
    monthlyValue: 1250,
    startDate: "2025-06-01",
    endDate: null,
    document: null,
  },
];

export const mockEquipment: Equipment[] = [
  {
    id: "equip-1",
    condominiumId: "1",
    type: "elevador",
    brand: "Schindler",
    installationDate: "2018-05-12",
    location: "Torre A — caixa principal",
    status: "operational",
  },
  {
    id: "equip-2",
    condominiumId: "1",
    type: "bomba de água",
    brand: "Grundfos",
    installationDate: "2021-09-03",
    location: "Casa das máquinas da cave",
    status: "maintenance",
  },
  {
    id: "equip-3",
    condominiumId: "2",
    type: "elevador",
    brand: "Otis",
    installationDate: "2020-07-20",
    location: "Núcleo B",
    status: "operational",
  },
];
