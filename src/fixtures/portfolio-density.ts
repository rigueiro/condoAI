/**
 * Representative unit/owner density for demo condos 1–5.
 * Mega 8 (`m8-*`) already covers the large building; these fillers make
 * live `condoStats` / collection summaries honest without UI mocks.
 *
 * Existing named units (u1, u2, …) keep their ids/permillage so portal and
 * Ana's ledger story stay stable. Fillers absorb the remaining ‰ to 1000.
 */
import type { Owner, Unit } from "@/types";

export type OwnerSeed = Omit<Owner, "monthlyQuota">;

type FillerSpec = {
  id: string;
  label: string;
  floor: string;
  permillage: number;
  type: Unit["type"];
  areaSqm: number;
  /** Omit for vacant. */
  ownerId?: string;
  extraOccupancies?: Unit["occupancies"];
};

function ownerSeed(
  id: string,
  fullName: string,
  phone: string,
  email: string,
  taxId: string,
  entryDate: string,
): OwnerSeed {
  return {
    id,
    fullName,
    contacts: { phone, email, mailingAddress: null },
    taxId,
    documents: [],
    entryDate,
    exitDate: null,
  };
}

/** Extra CRM people for denser demo buildings (ids 8–20; Mega 8 uses m8-*). */
export const densityOwnerSeeds: OwnerSeed[] = [
  ownerSeed(
    "8",
    "Helena Duarte Nunes",
    "+351 910 111 222",
    "helena.nunes@email.pt",
    "291112223",
    "2024-02-01",
  ),
  ownerSeed(
    "9",
    "Tiago Miguel Reis",
    "+351 910 222 333",
    "tiago.reis@email.pt",
    "292223334",
    "2023-06-15",
  ),
  ownerSeed(
    "10",
    "Sofia Raquel Pinto",
    "+351 910 333 444",
    "sofia.pinto@email.pt",
    "293334445",
    "2024-09-01",
  ),
  ownerSeed(
    "11",
    "André Luís Correia",
    "+351 910 444 555",
    "andre.correia@email.pt",
    "294445556",
    "2022-01-20",
  ),
  ownerSeed(
    "12",
    "Catarina Isabel Freitas",
    "+351 910 555 666",
    "catarina.freitas@email.pt",
    "295556667",
    "2025-01-10",
  ),
  ownerSeed(
    "13",
    "Miguel Ângelo Rocha",
    "+351 910 666 777",
    "miguel.rocha@email.pt",
    "296667778",
    "2023-03-03",
  ),
  ownerSeed(
    "14",
    "Beatriz Filipa Mendes",
    "+351 910 777 888",
    "beatriz.mendes@email.pt",
    "297778889",
    "2024-11-12",
  ),
  ownerSeed(
    "15",
    "Nuno Paulo Carvalho",
    "+351 910 888 999",
    "nuno.carvalho@email.pt",
    "298889990",
    "2021-08-08",
  ),
  ownerSeed(
    "16",
    "Rita Alexandra Gomes",
    "+351 911 101 202",
    "rita.gomes@email.pt",
    "291012023",
    "2025-04-01",
  ),
  ownerSeed(
    "17",
    "Paulo Jorge Teixeira",
    "+351 911 202 303",
    "paulo.teixeira@email.pt",
    "292023034",
    "2022-10-18",
  ),
  ownerSeed(
    "18",
    "Inês Maria Barbosa",
    "+351 911 303 404",
    "ines.barbosa@email.pt",
    "293034045",
    "2023-12-05",
  ),
  ownerSeed(
    "19",
    "José António Vieira",
    "+351 911 404 505",
    "jose.vieira@email.pt",
    "294045056",
    "2020-05-22",
  ),
  ownerSeed(
    "20",
    "Marta Cristina Lopes",
    "+351 911 505 606",
    "marta.lopes@email.pt",
    "295056067",
    "2024-07-30",
  ),
  /** Representative only — no owned fraction. */
  ownerSeed(
    "21",
    "Dr. Luís Fernando Abreu",
    "+351 912 606 707",
    "luis.abreu@email.pt",
    "296067078",
    "2025-02-01",
  ),
];

function unitFromSpec(condoId: string, spec: FillerSpec): Unit {
  const occupancies: Unit["occupancies"] = [];
  if (spec.ownerId) {
    occupancies.push({ ownerId: spec.ownerId, role: "owner" });
  }
  if (spec.extraOccupancies) {
    occupancies.push(...spec.extraOccupancies);
  }
  return {
    id: spec.id,
    condominiumId: condoId,
    label: spec.label,
    floor: spec.floor,
    permillage: spec.permillage,
    type: spec.type,
    areaSqm: spec.areaSqm,
    occupancies,
  };
}

/** Condo 1 remaining ‰ after u1/u1g/u3/u6 (83). */
const CONDO_1_FILLERS: FillerSpec[] = [
  {
    id: "u1-vacant",
    label: "A-203",
    floor: "2",
    permillage: 24,
    type: "apartment",
    areaSqm: 82,
    // vacant — sale in progress
  },
  {
    id: "u1-shop",
    label: "Lj-01",
    floor: "0",
    permillage: 40,
    type: "shop",
    areaSqm: 55,
    ownerId: "8",
  },
  {
    id: "u1-park",
    label: "P-12",
    floor: "-1",
    permillage: 6,
    type: "parking",
    areaSqm: 12,
    ownerId: "3",
  },
  {
    id: "u1-rep",
    label: "D-401",
    floor: "4",
    permillage: 30,
    type: "apartment",
    areaSqm: 105,
    ownerId: "9",
    extraOccupancies: [{ ownerId: "21", role: "representative" }],
  },
  {
    id: "u1-a201",
    label: "A-201",
    floor: "2",
    permillage: 27,
    type: "apartment",
    areaSqm: 90,
    ownerId: "10",
  },
  {
    id: "u1-b201",
    label: "B-201",
    floor: "2",
    permillage: 26,
    type: "apartment",
    areaSqm: 88,
    ownerId: "11",
  },
  {
    id: "u1-c101",
    label: "C-101",
    floor: "1",
    permillage: 25,
    type: "apartment",
    areaSqm: 85,
    ownerId: "12",
  },
  {
    id: "u1-c201",
    label: "C-201",
    floor: "2",
    permillage: 24,
    type: "apartment",
    areaSqm: 80,
    ownerId: "13",
  },
  {
    id: "u1-d101",
    label: "D-101",
    floor: "1",
    permillage: 23,
    type: "apartment",
    areaSqm: 78,
    ownerId: "14",
  },
  {
    id: "u1-d201",
    label: "D-201",
    floor: "2",
    permillage: 22,
    type: "apartment",
    areaSqm: 76,
    ownerId: "15",
  },
  {
    id: "u1-e101",
    label: "E-101",
    floor: "1",
    permillage: 180,
    type: "apartment",
    areaSqm: 140,
    ownerId: "16",
  },
  {
    id: "u1-e201",
    label: "E-201",
    floor: "2",
    permillage: 180,
    type: "apartment",
    areaSqm: 140,
    ownerId: "17",
  },
  {
    id: "u1-f101",
    label: "F-101",
    floor: "1",
    permillage: 155,
    type: "apartment",
    areaSqm: 130,
    ownerId: "18",
  },
  {
    id: "u1-f201",
    label: "F-201",
    floor: "2",
    permillage: 155,
    type: "apartment",
    areaSqm: 130,
    ownerId: "19",
  },
];

/** Condo 2 remaining after u2+u5 (38). High collection cohort. */
const CONDO_2_FILLERS: FillerSpec[] = [
  {
    id: "u2-vacant",
    label: "C-110",
    floor: "11",
    permillage: 22,
    type: "apartment",
    areaSqm: 95,
  },
  {
    id: "u2-shop",
    label: "Lj-T1",
    floor: "0",
    permillage: 45,
    type: "shop",
    areaSqm: 70,
    ownerId: "8",
  },
  {
    id: "u2-g01",
    label: "G-01",
    floor: "-1",
    permillage: 10,
    type: "garage",
    areaSqm: 16,
    ownerId: "2",
  },
  {
    id: "u2-a301",
    label: "A-301",
    floor: "3",
    permillage: 95,
    type: "apartment",
    areaSqm: 125,
    ownerId: "10",
  },
  {
    id: "u2-a401",
    label: "A-401",
    floor: "4",
    permillage: 95,
    type: "apartment",
    areaSqm: 125,
    ownerId: "11",
  },
  {
    id: "u2-b301",
    label: "B-301",
    floor: "3",
    permillage: 90,
    type: "apartment",
    areaSqm: 118,
    ownerId: "12",
  },
  {
    id: "u2-b401",
    label: "B-401",
    floor: "4",
    permillage: 90,
    type: "apartment",
    areaSqm: 118,
    ownerId: "13",
  },
  {
    id: "u2-c301",
    label: "C-301",
    floor: "3",
    permillage: 85,
    type: "apartment",
    areaSqm: 110,
    ownerId: "14",
  },
  {
    id: "u2-c401",
    label: "C-401",
    floor: "4",
    permillage: 85,
    type: "apartment",
    areaSqm: 110,
    ownerId: "15",
  },
  {
    id: "u2-d501",
    label: "D-501",
    floor: "5",
    permillage: 115,
    type: "apartment",
    areaSqm: 150,
    ownerId: "16",
  },
  {
    id: "u2-d601",
    label: "D-601",
    floor: "6",
    permillage: 115,
    type: "apartment",
    areaSqm: 150,
    ownerId: "17",
  },
  {
    id: "u2-e701",
    label: "E-701",
    floor: "7",
    permillage: 115,
    type: "apartment",
    areaSqm: 148,
    ownerId: "18",
  },
];

/** Condo 3 — new-ish / sparse. Remaining after vacant 1C (45). */
const CONDO_3_FILLERS: FillerSpec[] = [
  {
    id: "u3-1a",
    label: "1A",
    floor: "1",
    permillage: 95,
    type: "apartment",
    areaSqm: 140,
    ownerId: "10",
  },
  {
    id: "u3-1b",
    label: "1B",
    floor: "1",
    permillage: 90,
    type: "apartment",
    areaSqm: 135,
    ownerId: "11",
  },
  {
    id: "u3-2a",
    label: "2A",
    floor: "2",
    permillage: 95,
    type: "apartment",
    areaSqm: 140,
    ownerId: "12",
  },
  {
    id: "u3-2b",
    label: "2B",
    floor: "2",
    permillage: 90,
    type: "apartment",
    areaSqm: 135,
    ownerId: "13",
  },
  {
    id: "u3-2c",
    label: "2C",
    floor: "2",
    permillage: 85,
    type: "apartment",
    areaSqm: 128,
    ownerId: "14",
  },
  {
    id: "u3-3a",
    label: "3A",
    floor: "3",
    permillage: 100,
    type: "apartment",
    areaSqm: 145,
    ownerId: "15",
  },
  {
    id: "u3-3b",
    label: "3B",
    floor: "3",
    permillage: 100,
    type: "apartment",
    areaSqm: 145,
    ownerId: "16",
  },
  {
    id: "u3-g01",
    label: "G-01",
    floor: "-1",
    permillage: 50,
    type: "garage",
    areaSqm: 20,
    ownerId: "10",
  },
  {
    id: "u3-park",
    label: "P-01",
    floor: "-1",
    permillage: 50,
    type: "parking",
    areaSqm: 14,
    ownerId: "11",
  },
  {
    id: "u3-vacant2",
    label: "3C",
    floor: "3",
    permillage: 200,
    type: "apartment",
    areaSqm: 145,
  },
];

/** Condo 4 remaining after u4 (12). */
const CONDO_4_FILLERS: FillerSpec[] = [
  {
    id: "u4-shop",
    label: "Lj-P0",
    floor: "0",
    permillage: 48,
    type: "shop",
    areaSqm: 90,
    ownerId: "19",
  },
  {
    id: "u4-a120",
    label: "A-120",
    floor: "12",
    permillage: 80,
    type: "apartment",
    areaSqm: 130,
    ownerId: "8",
  },
  {
    id: "u4-b120",
    label: "B-120",
    floor: "12",
    permillage: 80,
    type: "apartment",
    areaSqm: 130,
    ownerId: "9",
  },
  {
    id: "u4-c130",
    label: "C-130",
    floor: "13",
    permillage: 85,
    type: "apartment",
    areaSqm: 138,
    ownerId: "10",
  },
  {
    id: "u4-d140",
    label: "D-140",
    floor: "14",
    permillage: 85,
    type: "apartment",
    areaSqm: 138,
    ownerId: "11",
  },
  {
    id: "u4-e100",
    label: "E-100",
    floor: "10",
    permillage: 90,
    type: "apartment",
    areaSqm: 142,
    ownerId: "12",
  },
  {
    id: "u4-e110",
    label: "E-110",
    floor: "11",
    permillage: 90,
    type: "apartment",
    areaSqm: 142,
    ownerId: "13",
  },
  {
    id: "u4-f080",
    label: "F-080",
    floor: "8",
    permillage: 100,
    type: "apartment",
    areaSqm: 155,
    ownerId: "14",
  },
  {
    id: "u4-f090",
    label: "F-090",
    floor: "9",
    permillage: 100,
    type: "apartment",
    areaSqm: 155,
    ownerId: "15",
  },
  {
    id: "u4-vacant",
    label: "G-160",
    floor: "16",
    permillage: 170,
    type: "apartment",
    areaSqm: 120,
  },
  {
    id: "u4-park",
    label: "P-44",
    floor: "-2",
    permillage: 20,
    type: "parking",
    areaSqm: 13,
    ownerId: "4",
  },
  {
    id: "u4-g01",
    label: "G-01",
    floor: "-1",
    permillage: 40,
    type: "garage",
    areaSqm: 18,
    ownerId: "4",
  },
];

/** Condo 5 — Quinta das Lagoas had no units; full roster. */
const CONDO_5_UNITS: FillerSpec[] = [
  {
    id: "u5-t01",
    label: "T-01",
    floor: "0",
    permillage: 110,
    type: "apartment",
    areaSqm: 160,
    ownerId: "16",
  },
  {
    id: "u5-t02",
    label: "T-02",
    floor: "0",
    permillage: 110,
    type: "apartment",
    areaSqm: 160,
    ownerId: "17",
  },
  {
    id: "u5-t03",
    label: "T-03",
    floor: "0",
    permillage: 105,
    type: "apartment",
    areaSqm: 155,
    ownerId: "18",
  },
  {
    id: "u5-t04",
    label: "T-04",
    floor: "0",
    permillage: 105,
    type: "apartment",
    areaSqm: 155,
    ownerId: "19",
  },
  {
    id: "u5-t05",
    label: "T-05",
    floor: "0",
    permillage: 100,
    type: "apartment",
    areaSqm: 150,
    ownerId: "20",
  },
  {
    id: "u5-t06",
    label: "T-06",
    floor: "0",
    permillage: 100,
    type: "apartment",
    areaSqm: 150,
    ownerId: "8",
  },
  {
    id: "u5-t07",
    label: "T-07",
    floor: "0",
    permillage: 95,
    type: "apartment",
    areaSqm: 145,
    ownerId: "9",
  },
  {
    id: "u5-t08",
    label: "T-08",
    floor: "0",
    permillage: 95,
    type: "apartment",
    areaSqm: 145,
    ownerId: "10",
  },
  {
    id: "u5-vacant",
    label: "T-09",
    floor: "0",
    permillage: 90,
    type: "apartment",
    areaSqm: 140,
  },
  {
    id: "u5-g01",
    label: "G-01",
    floor: "-1",
    permillage: 30,
    type: "garage",
    areaSqm: 22,
    ownerId: "16",
  },
  {
    id: "u5-park",
    label: "P-01",
    floor: "-1",
    permillage: 30,
    type: "parking",
    areaSqm: 14,
    ownerId: "17",
  },
  {
    id: "u5-shop",
    label: "Lj-01",
    floor: "0",
    permillage: 30,
    type: "shop",
    areaSqm: 40,
    ownerId: "20",
  },
];

export function densityUnitsForCondo(condoId: string): Unit[] {
  const specs =
    condoId === "1"
      ? CONDO_1_FILLERS
      : condoId === "2"
        ? CONDO_2_FILLERS
        : condoId === "3"
          ? CONDO_3_FILLERS
          : condoId === "4"
            ? CONDO_4_FILLERS
            : condoId === "5"
              ? CONDO_5_UNITS
              : [];
  return specs.map((spec) => unitFromSpec(condoId, spec));
}

export function allDensityUnits(): Unit[] {
  return ["1", "2", "3", "4", "5"].flatMap(densityUnitsForCondo);
}

/** Expected seeded unit counts after density fillers (named + filler). */
export const DEMO_UNIT_COUNTS: Record<string, number> = {
  "1": 4 + CONDO_1_FILLERS.length,
  "2": 2 + CONDO_2_FILLERS.length,
  "3": 1 + CONDO_3_FILLERS.length,
  "4": 1 + CONDO_4_FILLERS.length,
  "5": CONDO_5_UNITS.length,
};
