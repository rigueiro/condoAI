import type { Unit } from "@/types";
import { normalizeOccupancies } from "./occupancy";

export const UNIT_TYPES: Unit["type"][] = [
  "apartment",
  "shop",
  "garage",
  "parking",
  "other",
];

const UNIT_TYPE_SET = new Set<string>(UNIT_TYPES);

export const TOTAL_PERMILLAGE = 1000;
export const PERMILLAGE_TOLERANCE = 0.01;

export type PermillageSummary = {
  allocated: number;
  remaining: number;
  total: number;
  isComplete: boolean;
  isOver: boolean;
  isUnder: boolean;
};

export function isUnitType(value: string): value is Unit["type"] {
  return UNIT_TYPE_SET.has(value);
}

export function parseUnitType(value: string): Unit["type"] {
  const normalized = value.trim().toLowerCase();
  return isUnitType(normalized) ? normalized : "apartment";
}

export function parseDecimal(value: string): number {
  return Number(value.trim().replace(",", "."));
}

export function roundPermillage(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function sumPermillage(units: Unit[]): number {
  return roundPermillage(
    units.reduce((sum, unit) => sum + (Number(unit.permillage) || 0), 0),
  );
}

export function unitsForCondominium(
  units: Unit[],
  condominiumId: string,
): Unit[] {
  return units.filter((unit) => unit.condominiumId === condominiumId);
}

export function permillageSummary(
  units: Unit[],
  total = TOTAL_PERMILLAGE,
): PermillageSummary {
  const allocated = sumPermillage(units);
  const remaining = roundPermillage(total - allocated);
  return {
    allocated,
    remaining,
    total,
    isComplete: Math.abs(allocated - total) <= PERMILLAGE_TOLERANCE,
    isOver: allocated > total + PERMILLAGE_TOLERANCE,
    isUnder: allocated < total - PERMILLAGE_TOLERANCE,
  };
}

export function formatPermillage(value: number, locale?: string): string {
  return `${value.toLocaleString(locale, {
    maximumFractionDigits: 3,
  })}%`;
}

/** Primary fraction code used for sort (e.g. `L/V` → `L`, `AP` → `AP`). */
export function unitLabelCode(label: string): string {
  const primary = label.trim().split(/[\s/,]+/)[0] ?? "";
  return primary;
}

/**
 * Sort by identifier length first (one-letter codes, then two-letter, …),
 * then alphabetically within that group — matching Portuguese fraction registries.
 */
export function compareUnits(a: Unit, b: Unit): number {
  const codeA = unitLabelCode(a.label);
  const codeB = unitLabelCode(b.label);
  if (codeA.length !== codeB.length) {
    return codeA.length - codeB.length;
  }
  return a.label.localeCompare(b.label, undefined, {
    numeric: true,
    sensitivity: "base",
  });
}

export function buildEmptyUnit(condominiumId: string): Unit {
  return {
    id: crypto.randomUUID(),
    condominiumId,
    label: "",
    floor: null,
    permillage: 0,
    type: "apartment",
    areaSqm: null,
    occupancies: [],
  };
}

export const BULK_UNIT_ROW_MIN = 1;
export const BULK_UNIT_ROW_MAX = 100;
export const BULK_UNIT_ROW_DEFAULT = 5;

export type UnitDraft = {
  key: string;
  label: string;
  floor: string;
  type: Unit["type"];
  permillage: string;
  areaSqm: string;
};

export type UnitDraftField = "label" | "permillage" | "areaSqm";

export type UnitDraftFieldErrorCode =
  | "labelRequired"
  | "duplicateLabel"
  | "permillageRequired"
  | "permillageExceeds"
  | "areaInvalid";

export type UnitDraftValidation = {
  ok: boolean;
  rowErrors: Record<string, Partial<Record<UnitDraftField, UnitDraftFieldErrorCode>>>;
  globalError: "permillageExceedsTotal" | null;
};

export function clampBulkRowCount(value: number): number {
  if (!Number.isFinite(value)) return BULK_UNIT_ROW_DEFAULT;
  return Math.min(
    BULK_UNIT_ROW_MAX,
    Math.max(BULK_UNIT_ROW_MIN, Math.trunc(value)),
  );
}

export function defaultBulkRowCount(
  existingUnitCount: number,
  declaredNumberOfUnits: number,
): number {
  if (existingUnitCount === 0 && declaredNumberOfUnits >= BULK_UNIT_ROW_MIN) {
    return clampBulkRowCount(declaredNumberOfUnits);
  }
  return BULK_UNIT_ROW_DEFAULT;
}

export function createUnitDraft(): UnitDraft {
  return {
    key: crypto.randomUUID(),
    label: "",
    floor: "",
    type: "apartment",
    permillage: "",
    areaSqm: "",
  };
}

export function createUnitDrafts(count: number): UnitDraft[] {
  const n = clampBulkRowCount(count);
  return Array.from({ length: n }, () => createUnitDraft());
}

export function isUnitDraftDirty(draft: UnitDraft): boolean {
  return (
    draft.label.trim() !== "" ||
    draft.floor.trim() !== "" ||
    draft.permillage.trim() !== "" ||
    draft.areaSqm.trim() !== "" ||
    draft.type !== "apartment"
  );
}

export function unitFromDraft(draft: UnitDraft, condominiumId: string): Unit {
  const areaRaw = draft.areaSqm.trim();
  return {
    ...buildEmptyUnit(condominiumId),
    label: draft.label.trim(),
    floor: draft.floor.trim() || null,
    type: isUnitType(draft.type) ? draft.type : "apartment",
    permillage: roundPermillage(parseDecimal(draft.permillage)),
    areaSqm: areaRaw ? parseDecimal(areaRaw) : null,
  };
}

/** Evenly fill empty permillage cells from the remaining budget. */
export function splitRemainingPermillage(
  drafts: UnitDraft[],
  remaining: number,
): UnitDraft[] {
  const emptyIndexes = drafts
    .map((draft, index) => (draft.permillage.trim() === "" ? index : -1))
    .filter((index) => index >= 0);

  if (emptyIndexes.length === 0) return drafts;

  const budget = Math.max(0, roundPermillage(remaining));
  if (budget <= 0) {
    return drafts.map((draft) =>
      draft.permillage.trim() === "" ? { ...draft, permillage: "" } : draft,
    );
  }

  const share = roundPermillage(budget / emptyIndexes.length);
  let allocated = 0;
  const next = drafts.map((draft) => ({ ...draft }));

  emptyIndexes.forEach((index, i) => {
    const isLast = i === emptyIndexes.length - 1;
    const value = isLast
      ? roundPermillage(budget - allocated)
      : share;
    allocated = roundPermillage(allocated + value);
    next[index] = {
      ...next[index],
      permillage: value > 0 ? String(value) : "",
    };
  });

  return next;
}

export function validateUnitDrafts(
  drafts: UnitDraft[],
  existingUnits: Unit[],
  remainingPermillage: number,
): UnitDraftValidation {
  const rowErrors: UnitDraftValidation["rowErrors"] = {};
  const seenLabels = new Map<string, string>();
  const existingLabels = new Set(
    existingUnits.map((unit) => unit.label.trim().toLowerCase()),
  );

  let draftPermillageSum = 0;

  for (const draft of drafts) {
    const errors: Partial<Record<UnitDraftField, UnitDraftFieldErrorCode>> = {};
    const label = draft.label.trim();
    const labelKey = label.toLowerCase();

    if (!label) {
      errors.label = "labelRequired";
    } else if (existingLabels.has(labelKey) || seenLabels.has(labelKey)) {
      errors.label = "duplicateLabel";
    } else {
      seenLabels.set(labelKey, draft.key);
    }

    const permillageRaw = draft.permillage.trim();
    const permillage = parseDecimal(permillageRaw);
    if (!permillageRaw || !Number.isFinite(permillage) || permillage <= 0) {
      errors.permillage = "permillageRequired";
    } else {
      draftPermillageSum = roundPermillage(draftPermillageSum + permillage);
    }

    if (draft.areaSqm.trim()) {
      const area = parseDecimal(draft.areaSqm);
      if (!Number.isFinite(area) || area < 0) {
        errors.areaSqm = "areaInvalid";
      }
    }

    if (Object.keys(errors).length > 0) {
      rowErrors[draft.key] = errors;
    }
  }

  const remaining = roundPermillage(remainingPermillage);
  let globalError: UnitDraftValidation["globalError"] = null;
  if (
    draftPermillageSum > remaining + PERMILLAGE_TOLERANCE &&
    Object.values(rowErrors).every((row) => !row.permillage)
  ) {
    globalError = "permillageExceedsTotal";
    // Mark each row with a positive permillage so the grid highlights the issue.
    for (const draft of drafts) {
      const permillage = parseDecimal(draft.permillage);
      if (Number.isFinite(permillage) && permillage > 0) {
        rowErrors[draft.key] = {
          ...rowErrors[draft.key],
          permillage: "permillageExceeds",
        };
      }
    }
  }

  return {
    ok: Object.keys(rowErrors).length === 0 && globalError === null,
    rowErrors,
    globalError,
  };
}

export function normalizeUnit(unit: Unit): Unit {
  const permillage = roundPermillage(Number(unit.permillage));
  const areaSqm = unit.areaSqm == null ? null : Number(unit.areaSqm);
  return {
    ...unit,
    label: unit.label.trim(),
    floor: unit.floor?.toString().trim() || null,
    permillage: Number.isFinite(permillage) ? permillage : 0,
    type: isUnitType(unit.type) ? unit.type : "apartment",
    areaSqm: areaSqm == null || !Number.isFinite(areaSqm) ? null : areaSqm,
    occupancies: normalizeOccupancies(unit.occupancies),
  };
}
