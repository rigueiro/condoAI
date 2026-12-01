import { describe, expect, it } from "vitest";
import type { Unit } from "@/types";
import {
  BULK_UNIT_ROW_DEFAULT,
  BULK_UNIT_ROW_MAX,
  clampBulkRowCount,
  compareUnits,
  createUnitDraft,
  createUnitDrafts,
  defaultBulkRowCount,
  isUnitDraftDirty,
  splitRemainingPermillage,
  unitFromDraft,
  unitLabelCode,
  validateUnitDrafts,
  type UnitDraft,
} from "./units";

function draft(partial: Partial<UnitDraft> & Pick<UnitDraft, "key">): UnitDraft {
  return {
    label: "",
    floor: "",
    type: "apartment",
    permillage: "",
    areaSqm: "",
    ...partial,
  };
}

function existing(label: string, permillage = 100): Unit {
  return {
    id: `u-${label}`,
    condominiumId: "c1",
    label,
    floor: null,
    permillage,
    type: "apartment",
    areaSqm: null,
    occupancies: [],
  };
}

function unit(label: string): Unit {
  return existing(label);
}

describe("unitLabelCode", () => {
  it("takes the primary code before separators", () => {
    expect(unitLabelCode("L/V")).toBe("L");
    expect(unitLabelCode("AP")).toBe("AP");
    expect(unitLabelCode(" A ")).toBe("A");
  });
});

describe("compareUnits", () => {
  it("lists one-letter identifiers before two-letter ones", () => {
    const labels = ["AA", "B", "A", "Z", "BA", "M", "L/V"]
      .map(unit)
      .sort(compareUnits)
      .map((u) => u.label);
    expect(labels).toEqual(["A", "B", "L/V", "M", "Z", "AA", "BA"]);
  });
});

describe("clampBulkRowCount", () => {
  it("clamps to the allowed range and truncates decimals", () => {
    expect(clampBulkRowCount(0)).toBe(1);
    expect(clampBulkRowCount(12.9)).toBe(12);
    expect(clampBulkRowCount(BULK_UNIT_ROW_MAX + 50)).toBe(BULK_UNIT_ROW_MAX);
    expect(clampBulkRowCount(Number.NaN)).toBe(BULK_UNIT_ROW_DEFAULT);
  });
});

describe("defaultBulkRowCount", () => {
  it("uses the declared condo size when the registry is empty", () => {
    expect(defaultBulkRowCount(0, 24)).toBe(24);
  });

  it("falls back to the default once fractions already exist", () => {
    expect(defaultBulkRowCount(3, 24)).toBe(BULK_UNIT_ROW_DEFAULT);
  });
});

describe("createUnitDrafts", () => {
  it("creates the clamped number of blank drafts", () => {
    const drafts = createUnitDrafts(3);
    expect(drafts).toHaveLength(3);
    expect(new Set(drafts.map((d) => d.key)).size).toBe(3);
    expect(drafts.every((d) => !isUnitDraftDirty(d))).toBe(true);
  });
});

describe("isUnitDraftDirty", () => {
  it("treats default apartment drafts as clean", () => {
    expect(isUnitDraftDirty(createUnitDraft())).toBe(false);
  });

  it("marks drafts dirty when any field is filled", () => {
    expect(isUnitDraftDirty(draft({ key: "1", label: "A-1" }))).toBe(true);
    expect(isUnitDraftDirty(draft({ key: "2", type: "garage" }))).toBe(true);
  });
});

describe("splitRemainingPermillage", () => {
  it("fills only empty permillage cells and keeps the total", () => {
    const drafts = [
      draft({ key: "a", label: "A", permillage: "100" }),
      draft({ key: "b", label: "B" }),
      draft({ key: "c", label: "C" }),
      draft({ key: "d", label: "D" }),
    ];
    const next = splitRemainingPermillage(drafts, 900);
    expect(next[0].permillage).toBe("100");
    expect(next[1].permillage).toBe("300");
    expect(next[2].permillage).toBe("300");
    expect(next[3].permillage).toBe("300");
  });

  it("puts rounding remainder on the last empty cell", () => {
    const drafts = [
      draft({ key: "a" }),
      draft({ key: "b" }),
      draft({ key: "c" }),
    ];
    const next = splitRemainingPermillage(drafts, 1000);
    const values = next.map((d) => Number(d.permillage));
    expect(values.reduce((sum, n) => sum + n, 0)).toBeCloseTo(1000, 3);
    expect(next[0].permillage).toBe("333.333");
    expect(next[1].permillage).toBe("333.333");
    expect(next[2].permillage).toBe("333.334");
  });

  it("leaves drafts unchanged when every permillage is already set", () => {
    const drafts = [
      draft({ key: "a", permillage: "10" }),
      draft({ key: "b", permillage: "20" }),
    ];
    expect(splitRemainingPermillage(drafts, 970)).toEqual(drafts);
  });
});

describe("validateUnitDrafts", () => {
  it("accepts a complete batch within the remaining budget", () => {
    const drafts = [
      draft({ key: "a", label: "A-1", permillage: "400" }),
      draft({ key: "b", label: "A-2", permillage: "600" }),
    ];
    const result = validateUnitDrafts(drafts, [], 1000);
    expect(result.ok).toBe(true);
    expect(result.globalError).toBeNull();
  });

  it("flags missing labels, duplicates, and invalid area", () => {
    const drafts = [
      draft({ key: "a", label: "", permillage: "10" }),
      draft({ key: "b", label: "A-1", permillage: "10", areaSqm: "-2" }),
      draft({ key: "c", label: "A-1", permillage: "10" }),
    ];
    const result = validateUnitDrafts(drafts, [existing("B-1")], 1000);
    expect(result.ok).toBe(false);
    expect(result.rowErrors.a?.label).toBe("labelRequired");
    expect(result.rowErrors.b?.areaSqm).toBe("areaInvalid");
    expect(result.rowErrors.c?.label).toBe("duplicateLabel");
  });

  it("rejects labels that already exist on the condominium", () => {
    const drafts = [
      draft({ key: "a", label: "A-1", permillage: "50" }),
    ];
    const result = validateUnitDrafts(drafts, [existing("a-1")], 900);
    expect(result.ok).toBe(false);
    expect(result.rowErrors.a?.label).toBe("duplicateLabel");
  });

  it("rejects a batch that exceeds remaining permillage", () => {
    const drafts = [
      draft({ key: "a", label: "A-1", permillage: "600" }),
      draft({ key: "b", label: "A-2", permillage: "600" }),
    ];
    const result = validateUnitDrafts(drafts, [], 1000);
    expect(result.ok).toBe(false);
    expect(result.globalError).toBe("permillageExceedsTotal");
    expect(result.rowErrors.a?.permillage).toBe("permillageExceeds");
    expect(result.rowErrors.b?.permillage).toBe("permillageExceeds");
  });
});

describe("unitFromDraft", () => {
  it("maps draft strings into a Unit", () => {
    const unit = unitFromDraft(
      draft({
        key: "a",
        label: "  Loja 1 ",
        floor: " R/C ",
        type: "shop",
        permillage: "12,5",
        areaSqm: "40",
      }),
      "condo-1",
    );
    expect(unit.condominiumId).toBe("condo-1");
    expect(unit.label).toBe("Loja 1");
    expect(unit.floor).toBe("R/C");
    expect(unit.type).toBe("shop");
    expect(unit.permillage).toBe(12.5);
    expect(unit.areaSqm).toBe(40);
    expect(unit.occupancies).toEqual([]);
  });
});
