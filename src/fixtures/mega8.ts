import type {
  AnnualBudget,
  BankAccount,
  Certificate,
  Condominium,
  Expense,
  InsurancePolicy,
  Owner,
  QuotaPayment,
  Unit,
} from "@/types";
import { DEMO_PDF } from "./demo-files";

/** Next free condo id after Jardins…Quinta das Lagoas. */
export const MEGA8_CONDO_ID = "6";
export const MEGA8_UNIT_COUNT = 51;

/** Half year under management: Jul–Dec 2026. */
export const MEGA8_MONTHS = [
  "2026-07",
  "2026-08",
  "2026-09",
  "2026-10",
  "2026-11",
  "2026-12",
] as const;

const BLOCKS = ["A", "B", "C"] as const;
const FLOORS = 17; // 17 × 3 = 51

const FIRST_NAMES = [
  "Ana",
  "Bruno",
  "Carla",
  "Diogo",
  "Elisa",
  "Fábio",
  "Helena",
  "Ivo",
  "Joana",
  "Kevin",
  "Lara",
  "Miguel",
  "Nádia",
  "Óscar",
  "Patrícia",
  "Rui",
  "Sara",
  "Tiago",
  "Úrsula",
  "Vasco",
  "Wanda",
  "Xavier",
  "Yara",
  "Zé",
  "Beatriz",
  "Cristiano",
  "Daniela",
] as const;

const MIDDLE_NAMES = [
  "Sofia",
  "Pedro",
  "Clara",
  "Manuel",
  "Beatriz",
  "Jorge",
  "Isabel",
  "Nuno",
  "Luísa",
  "André",
] as const;

const LAST_NAMES = [
  "Silva",
  "Santos",
  "Ferreira",
  "Pereira",
  "Oliveira",
  "Costa",
  "Rodrigues",
  "Martins",
  "Jesus",
  "Sousa",
  "Fernandes",
  "Gonçalves",
  "Lopes",
  "Marques",
  "Almeida",
  "Ribeiro",
  "Pinto",
  "Carvalho",
  "Teixeira",
  "Moreira",
] as const;

export type Mega8OwnerSeed = Omit<Owner, "monthlyQuota">;

export const mega8Condominium: Condominium = {
  id: MEGA8_CONDO_ID,
  name: "Edifício Mega 8",
  address: {
    street: "Avenida Dom João II 8",
    postalCode: "1990-083",
    parish: "Parque das Nações",
    municipality: "Lisboa",
  },
  taxId: "517884062",
  deedDate: "2019-11-22",
  propertyRegistryNumber: "CRT-LX-2019-08808",
  numberOfUnits: MEGA8_UNIT_COUNT,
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
  constitutiveTitle: DEMO_PDF,
  internalRegulations: {
    version: "1.0",
    date: "2020-01-15",
    file: DEMO_PDF,
  },
};

/** Approved 2026 ordinary budget scaled for 51 fractions. */
export const mega8Budget: AnnualBudget = {
  id: "b8",
  condominiumId: MEGA8_CONDO_ID,
  year: 2026,
  valuesByCategory: {
    cleaning: 19_200,
    electricity: 15_600,
    insurance: 10_800,
    maintenance: 26_400,
    concierge: 14_400,
  },
  reserveFund: 10_800,
  status: "approved",
};

export const mega8BankAccount: BankAccount = {
  id: "ba6",
  condominiumId: MEGA8_CONDO_ID,
  bank: "Millennium BCP",
  iban: "PT50 0033 0000 4550 8800 0008 6",
  currentBalance: 61_240,
  purpose: "current",
  purposeLabel: null,
};

export const mega8Insurance: InsurancePolicy = {
  id: "ins6",
  condominiumId: MEGA8_CONDO_ID,
  insurer: "Fidelidade",
  number: "AP-2026-88008",
  coverages: ["fire", "water-damage", "civil-liability", "earthquake"],
  insuredCapital: 9_600_000,
  annualPremium: 10_800,
  renewalDate: "2027-07-01",
};

export const mega8Certificate: Certificate = {
  id: "cert7",
  condominiumId: MEGA8_CONDO_ID,
  type: "energy",
  validity: "2028-06-30",
  file: DEMO_PDF,
};

export const mega8Expenses: Expense[] = [
  {
    id: "ex-m8-1",
    condominiumId: MEGA8_CONDO_ID,
    date: "2026-08-01",
    amount: 1_600,
    category: "cleaning",
    supplier: "Limpeza Parque Nações Lda.",
    vendorId: null,
    invoice: null,
  },
  {
    id: "ex-m8-2",
    condominiumId: MEGA8_CONDO_ID,
    date: "2026-10-05",
    amount: 2_850,
    category: "maintenance",
    supplier: "Elevadores Lisboa",
    vendorId: "vendor-1",
    invoice: DEMO_PDF,
  },
  {
    id: "ex-m8-3",
    condominiumId: MEGA8_CONDO_ID,
    date: "2026-11-12",
    amount: 1_300,
    category: "electricity",
    supplier: "EDP Comercial",
    vendorId: null,
    invoice: null,
  },
];

function ownerIdForIndex(index: number): string {
  return `m8-${String(index + 1).padStart(2, "0")}`;
}

function unitIdForIndex(index: number): string {
  return `u-m8-${String(index + 1).padStart(2, "0")}`;
}

/** 31 units at 20‰ and 20 at 19‰ → 1000‰. */
function permillageForIndex(index: number): number {
  return index < 31 ? 20 : 19;
}

function areaForBlock(block: (typeof BLOCKS)[number]): number {
  if (block === "A") return 112;
  if (block === "B") return 98;
  return 86;
}

function slugName(fullName: string): string {
  return fullName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z]+/g, ".")
    .replace(/^\.|\.$/g, "");
}

export function buildMega8Units(): Unit[] {
  const units: Unit[] = [];
  let index = 0;
  for (let floor = 1; floor <= FLOORS; floor += 1) {
    for (const block of BLOCKS) {
      const ownerId = ownerIdForIndex(index);
      units.push({
        id: unitIdForIndex(index),
        condominiumId: MEGA8_CONDO_ID,
        label: `${block}-${floor}01`,
        floor: String(floor),
        permillage: permillageForIndex(index),
        type: "apartment",
        areaSqm: areaForBlock(block) + (floor % 3),
        occupancies: [{ ownerId, role: "owner" }],
      });
      index += 1;
    }
  }
  return units;
}

export function buildMega8OwnerSeeds(): Mega8OwnerSeed[] {
  return Array.from({ length: MEGA8_UNIT_COUNT }, (_, index) => {
    const first = FIRST_NAMES[index % FIRST_NAMES.length];
    const middle = MIDDLE_NAMES[index % MIDDLE_NAMES.length];
    const last = LAST_NAMES[(index * 3) % LAST_NAMES.length];
    const fullName = `${first} ${middle} ${last}`;
    const id = ownerIdForIndex(index);
    const phoneSuffix = String(100_000 + index * 137).slice(-6);
    return {
      id,
      fullName,
      contacts: {
        phone: `+351 91${phoneSuffix.slice(0, 1)} ${phoneSuffix.slice(1, 4)} ${phoneSuffix.slice(4)}`,
        email: `${slugName(fullName)}.${id}@email.pt`,
        mailingAddress: null,
      },
      taxId: String(300_000_000 + index * 17 + 8),
      documents: [],
      entryDate: index % 7 === 0 ? "2024-05-10" : "2026-07-01",
      exitDate: null,
    };
  });
}

/**
 * Six ordinary months for every Mega 8 owner. Chronic late payers leave a
 * trail of overdues; December is mostly pending (current management month).
 */
export function buildMega8Quotas(owners: Owner[]): QuotaPayment[] {
  const byId = new Map(owners.map((owner) => [owner.id, owner]));
  const rows: QuotaPayment[] = [];

  for (let index = 0; index < MEGA8_UNIT_COUNT; index += 1) {
    const ownerId = ownerIdForIndex(index);
    const amount = byId.get(ownerId)?.monthlyQuota ?? 0;
    const chronicLate = index % 9 === 0;
    const slowPayer = index % 5 === 2;

    for (const monthYear of MEGA8_MONTHS) {
      const month = Number(monthYear.slice(5));
      let status: QuotaPayment["status"] = "paid";

      if (month === 12) {
        status = index % 4 === 0 ? "paid" : "pending";
      } else if (month === 11) {
        if (chronicLate) status = "overdue";
        else if (slowPayer) status = "pending";
        else status = "paid";
      } else if (chronicLate && month >= 9) {
        status = "overdue";
      } else if (slowPayer && month === 10) {
        status = "overdue";
      } else {
        status = "paid";
      }

      rows.push({
        id: `q-c6-${ownerId}-${monthYear}`,
        ownerId,
        monthYear,
        amount,
        status,
        paymentDate: status === "paid" ? `${monthYear}-08` : null,
      });
    }
  }

  return rows;
}
