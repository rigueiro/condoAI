import type {
  AnnualBudget,
  BankAccount,
  Certificate,
  Condominium,
  Expense,
  InsurancePolicy,
  Occurrence,
  Owner,
  QuotaPayment,
  Unit,
  Vendor,
} from "@/types";
import type { Assembly } from "@/lib/assemblies/types";
import type { BoardMandate } from "@/lib/board/types";
import type { WorksProject, WorksState } from "@/lib/works/types";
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
  file: null,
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

function ownerFullNameForIndex(index: number): string {
  const first = FIRST_NAMES[index % FIRST_NAMES.length];
  const middle = MIDDLE_NAMES[index % MIDDLE_NAMES.length];
  const last = LAST_NAMES[(index * 3) % LAST_NAMES.length];
  return `${first} ${middle} ${last}`;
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
    const fullName = ownerFullNameForIndex(index);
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

const PRESIDENTE_ID = ownerIdForIndex(0); // Ana Sofia Silva
const SECRETARIO_ID = ownerIdForIndex(1); // Bruno Pedro Pereira
const VOGAL_ID = ownerIdForIndex(2); // Carla Clara Rodrigues

export const MEGA8_BOARD_ASSEMBLY_ID = "asm-m8-board-2026";
export const MEGA8_BOARD_AGENDA_ITEM_ID = "asm-m8-board-2026-i3";
export const MEGA8_BOARD_RESOLUTION_ID = "res-asm-m8-board-2026-i3";
export const MEGA8_MANDATE_ID = "md-mega8-2026";
export const MEGA8_WORKS_ROOF_ID = "works-m8-roof-1";
export const MEGA8_WORKS_GYM_ID = "works-m8-gym-1";

/** Vendors used by Mega 8 works and maintenance. */
export const mega8Vendors: Vendor[] = [
  {
    id: "vendor-m8-1",
    condominiumId: MEGA8_CONDO_ID,
    name: "Elevadores Parque Lda.",
    nif: "515880061",
    email: "apoio@elevadoresparque.pt",
    phone: "+351 21 895 1100",
    services: "elevadores",
    notes: "Contrato de manutenção dos dois elevadores.",
  },
  {
    id: "vendor-m8-2",
    condominiumId: MEGA8_CONDO_ID,
    name: "Obras Oriente Lda.",
    nif: "516770082",
    email: "orcamentos@obrasoriente.pt",
    phone: "+351 21 895 2200",
    services: "cobertura, fachada, zonas comuns",
    notes: "Adjudicada a impermeabilização da cobertura.",
  },
];

/**
 * Closed ordinary (handover + board election) and a summoned extraordinary
 * for the gym remodel still pending a vote.
 */
export const mega8Assemblies: Assembly[] = [
  {
    id: MEGA8_BOARD_ASSEMBLY_ID,
    condominiumId: MEGA8_CONDO_ID,
    type: "ordinary",
    status: "closed",
    title: "Assembleia ordinária 2026 — início de gestão",
    scheduledDate: "2026-07-08",
    scheduledTime: "18:30",
    location: "Sala de reuniões, Avenida Dom João II 8",
    call: 1,
    agenda: [
      {
        id: "asm-m8-board-2026-i1",
        order: 1,
        title: "Tomada de posse da administração profissional",
        description:
          "Confirmar o contrato de gestão com a CondoAI e o calendário de quotas.",
        majority: "absolute-present",
      },
      {
        id: "asm-m8-board-2026-i2",
        order: 2,
        title: "Orçamento ordinário de 2026",
        description: "Aprovar o orçamento e o fundo de reserva em vigor.",
        majority: "absolute-present",
      },
      {
        id: MEGA8_BOARD_AGENDA_ITEM_ID,
        order: 3,
        title: "Eleição da administração",
        description:
          "Eleger o presidente e os vogais para o mandato 2026/2027.",
        majority: "simple",
      },
    ],
    summons: {
      sentDate: "2026-06-20",
      method: "email",
      title: "Convocatória — assembleia ordinária 8 de julho de 2026",
      content:
        "Convoca-se a assembleia de condóminos do Edifício Mega 8 para o dia 8 de julho de 2026, às 18:30.\n\nOrdem de trabalhos:\n1. Tomada de posse da administração profissional\n2. Orçamento ordinário de 2026\n3. Eleição da administração\n\n—\nO Administrador",
      proof: null,
      delivery: null,
      signedByOwnerId: null,
      signedByOffice: "administrador",
    },
    attendance: [
      {
        ownerId: PRESIDENTE_ID,
        status: "present",
        representedByOwnerId: null,
      },
      {
        ownerId: SECRETARIO_ID,
        status: "present",
        representedByOwnerId: null,
      },
      {
        ownerId: VOGAL_ID,
        status: "present",
        representedByOwnerId: null,
      },
      {
        ownerId: ownerIdForIndex(4),
        status: "represented",
        representedByOwnerId: PRESIDENTE_ID,
      },
    ],
    votes: [
      {
        itemId: MEGA8_BOARD_AGENDA_ITEM_ID,
        ballots: {
          [PRESIDENTE_ID]: "for",
          [SECRETARIO_ID]: "for",
          [VOGAL_ID]: "for",
          [ownerIdForIndex(4)]: "for",
        },
      },
    ],
    minutes: {
      text: `A assembleia aprovou o orçamento de 2026 e elegeu ${ownerFullNameForIndex(0)} (presidente), ${ownerFullNameForIndex(1)} (secretário) e ${ownerFullNameForIndex(2)} (vogal) para o mandato de 8 de julho de 2026 a 7 de julho de 2027.`,
      file: DEMO_PDF,
      recordedAt: "2026-07-08",
    },
    resolutions: [
      {
        id: MEGA8_BOARD_RESOLUTION_ID,
        itemId: MEGA8_BOARD_AGENDA_ITEM_ID,
        title: "Eleição da administração",
        text: "Eleger o presidente e os vogais para o mandato 2026/2027.",
        forPermillage: 80,
        againstPermillage: 0,
        abstainPermillage: 0,
        passed: true,
      },
    ],
  },
  {
    id: "asm-m8-gym-2026",
    condominiumId: MEGA8_CONDO_ID,
    type: "extraordinary",
    status: "summoned",
    title: "Assembleia extraordinária — remodelação do ginásio",
    scheduledDate: "2026-12-18",
    scheduledTime: "19:00",
    location: "Sala de reuniões, Avenida Dom João II 8",
    call: 1,
    agenda: [
      {
        id: "asm-m8-gym-2026-i1",
        order: 1,
        title: "Remodelação do ginásio",
        description:
          "Aprovar a cotação da Obras Oriente Lda. e o lançamento da quota extraordinária.",
        majority: "qualified-total",
      },
    ],
    summons: {
      sentDate: "2026-12-01",
      method: "email",
      title: "Convocatória — remodelação do ginásio",
      content: `Assembleia extraordinária em 18 de dezembro de 2026, às 19:00, para deliberar sobre a remodelação do ginásio e a quota extraordinária.\n\n—\n${ownerFullNameForIndex(0)}\nPresidente da administração`,
      proof: null,
      delivery: null,
      signedByOwnerId: PRESIDENTE_ID,
      signedByOffice: "presidente",
    },
    attendance: [],
    votes: [],
    minutes: { text: "", file: null, recordedAt: null },
    resolutions: [],
  },
];

/** Active board elected at the July 2026 ordinary assembly. */
export const mega8Mandate: BoardMandate = {
  id: MEGA8_MANDATE_ID,
  number: "MD-2026-0002",
  condominiumId: MEGA8_CONDO_ID,
  startsOn: "2026-07-08",
  endsOn: "2027-07-07",
  assemblyId: MEGA8_BOARD_ASSEMBLY_ID,
  agendaItemId: MEGA8_BOARD_AGENDA_ITEM_ID,
  resolutionId: MEGA8_BOARD_RESOLUTION_ID,
  seats: [
    {
      id: "md-mega8-pres",
      ownerId: PRESIDENTE_ID,
      office: "presidente",
      canSignSummons: true,
    },
    {
      id: "md-mega8-sec",
      ownerId: SECRETARIO_ID,
      office: "secretario",
      canSignSummons: false,
    },
    {
      id: "md-mega8-vog",
      ownerId: VOGAL_ID,
      office: "vogal",
      canSignSummons: false,
    },
  ],
  notes: "Eleita na assembleia ordinária de 8 de julho de 2026.",
  supersededBy: null,
  createdAt: "2026-07-08T21:15:00.000Z",
  updatedAt: "2026-07-08T21:15:00.000Z",
};

export const mega8Occurrences: Occurrence[] = [
  {
    id: "occ-m8-1",
    condominiumId: MEGA8_CONDO_ID,
    ownerId: ownerIdForIndex(5),
    title: "Infiltração na cobertura do bloco A",
    description:
      "Manchas de humidade no teto do 17.º andar, junto à caixa de escadas do bloco A.",
    category: "LEAK_WATER_DAMAGE",
    unit: "A-1701",
    dateTime: "2026-08-14",
    status: "InProgress",
    priority: "HIGH",
    vendorId: "vendor-m8-2",
    assignedTo: "Obras Oriente Lda.",
    photos: [],
    comments: [
      {
        id: "occ-m8-1-c1",
        author: ownerFullNameForIndex(5),
        message: "A humidade aumentou depois da última chuva.",
        createdAt: "2026-08-14",
      },
      {
        id: "occ-m8-1-c2",
        author: "Gestor",
        message: "Aberta obra de impermeabilização; visita técnica marcada.",
        createdAt: "2026-08-16",
      },
    ],
    history: [
      {
        action: "reported",
        date: "2026-08-14",
        author: ownerFullNameForIndex(5),
      },
      { action: "assigned", date: "2026-08-16", author: "Gestor" },
    ],
  },
  {
    id: "occ-m8-2",
    condominiumId: MEGA8_CONDO_ID,
    ownerId: ownerIdForIndex(10),
    title: "Elevador do bloco B intermitente",
    description:
      "O elevador do bloco B falha nos andares altos e fica fora de serviço por alguns minutos.",
    category: "ELEVATOR",
    unit: "Átrio B",
    dateTime: "2026-09-22",
    status: "Scheduled",
    priority: "URGENT",
    vendorId: "vendor-m8-1",
    assignedTo: "Elevadores Parque Lda.",
    photos: [],
    comments: [],
    history: [
      {
        action: "reported",
        date: "2026-09-22",
        author: ownerFullNameForIndex(10),
      },
      { action: "assigned", date: "2026-09-23", author: "Gestor" },
    ],
  },
  {
    id: "occ-m8-3",
    condominiumId: MEGA8_CONDO_ID,
    ownerId: ownerIdForIndex(7),
    title: "Ruído no ginásio depois das 22h",
    description:
      "Uso do ginásio com música alta após o horário permitido no regulamento.",
    category: "NOISE",
    unit: "Ginásio",
    dateTime: "2026-10-05",
    status: "Acknowledged",
    priority: "MEDIUM",
    vendorId: null,
    assignedTo: "Equipa do edifício",
    photos: [],
    comments: [
      {
        id: "occ-m8-3-c1",
        author: "Gestor",
        message: "Enviado aviso aos condóminos e reforçada a afixação do horário.",
        createdAt: "2026-10-06",
      },
    ],
    history: [
      {
        action: "reported",
        date: "2026-10-05",
        author: ownerFullNameForIndex(7),
      },
      { action: "acknowledged", date: "2026-10-06", author: "Gestor" },
    ],
  },
  {
    id: "occ-m8-4",
    condominiumId: MEGA8_CONDO_ID,
    ownerId: null,
    title: "Iluminação da garagem a falhar",
    description:
      "Várias luminárias do piso -1 apagadas, com zonas escuras junto às entradas A e B.",
    category: "COMMON_AREA",
    unit: "Garagem",
    dateTime: "2026-11-03",
    status: "Open",
    priority: "MEDIUM",
    vendorId: null,
    assignedTo: null,
    photos: [],
    comments: [],
    history: [
      { action: "reported", date: "2026-11-03", author: "Porteiro" },
    ],
  },
];

const mega8RoofProject: WorksProject = {
  id: MEGA8_WORKS_ROOF_ID,
  number: "OB-2026-0003",
  condominiumId: MEGA8_CONDO_ID,
  title: "Impermeabilização da cobertura",
  description:
    "Infiltrações no bloco A. Adjudicada à Obras Oriente após visita técnica de agosto.",
  category: "roof",
  location: "Cobertura, bloco A",
  status: "in_progress",
  quotes: [
    {
      id: "quote-m8-roof-1",
      vendorId: "vendor-m8-2",
      amount: 24_800,
      description: "Membrana PVC, 320 m², 4 semanas, garantia 10 anos.",
      receivedAt: "2026-08-20",
      validUntil: "2026-11-20",
      document: DEMO_PDF,
    },
    {
      id: "quote-m8-roof-2",
      vendorId: "vendor-4",
      amount: 27_100,
      description: "Inclui substituição de ralos e guarda-corpos.",
      receivedAt: "2026-08-25",
      validUntil: "2026-11-25",
      document: null,
    },
  ],
  awardedQuoteId: "quote-m8-roof-1",
  assemblyId: MEGA8_BOARD_ASSEMBLY_ID,
  agendaItemId: null,
  resolutionId: null,
  resolutionPassed: null,
  extraordinaryQuotaId: null,
  vendorId: "vendor-m8-2",
  notes: "Obra em curso; ligada à ocorrência de infiltração no bloco A.",
  createdAt: "2026-08-16T09:00:00.000Z",
  updatedAt: "2026-10-02T14:00:00.000Z",
};

const mega8GymProject: WorksProject = {
  id: MEGA8_WORKS_GYM_ID,
  number: "OB-2026-0004",
  condominiumId: MEGA8_CONDO_ID,
  title: "Remodelação do ginásio",
  description:
    "Pavimento e equipamentos no fim de vida. Cotações recolhidas; assembleia marcada para 18 de dezembro.",
  category: "common-area",
  location: "Ginásio, piso 0",
  status: "pending_vote",
  quotes: [
    {
      id: "quote-m8-gym-1",
      vendorId: "vendor-m8-2",
      amount: 18_600,
      description: "Pavimento + pintura + 6 aparelhos cardio, 5 semanas.",
      receivedAt: "2026-11-10",
      validUntil: "2027-02-10",
      document: DEMO_PDF,
    },
  ],
  awardedQuoteId: null,
  assemblyId: "asm-m8-gym-2026",
  agendaItemId: "asm-m8-gym-2026-i1",
  resolutionId: null,
  resolutionPassed: null,
  extraordinaryQuotaId: null,
  vendorId: null,
  notes: "Aguardar deliberação da assembleia extraordinária.",
  createdAt: "2026-10-28T11:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
};

/** Works slice to merge into the demo WorksState. */
export function mega8WorksSlice(): Pick<
  WorksState,
  "projects" | "interventions"
> {
  return {
    projects: [mega8RoofProject, mega8GymProject],
    interventions: [
      {
        id: "int-m8-roof-1",
        condominiumId: MEGA8_CONDO_ID,
        projectId: MEGA8_WORKS_ROOF_ID,
        vendorId: "vendor-m8-2",
        date: "2026-10-02",
        description:
          "Remoção da membrana antiga e aplicação da primeira camada no bloco A.",
        cost: 8_400,
        company: "Obras Oriente Lda.",
        photos: [],
      },
      {
        id: "int-m8-roof-2",
        condominiumId: MEGA8_CONDO_ID,
        projectId: MEGA8_WORKS_ROOF_ID,
        vendorId: "vendor-m8-2",
        date: "2026-11-12",
        description: "Segunda camada e testes de estanquidade.",
        cost: 7_200,
        company: "Obras Oriente Lda.",
        photos: [],
      },
    ],
  };
}
