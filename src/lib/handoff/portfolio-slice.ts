import type { Owner, Unit } from "@/types";
import type { Portfolio } from "@/lib/portfolio/types";

export type OwnerRemap = {
  /** Owners moved with the same id (exclusive to this condo). */
  movedOwnerIds: string[];
  /** oldOwnerId → newOwnerId for owners that also own units in other condos on source. */
  clonedByOldId: Record<string, string>;
};

export type PortfolioSliceResult = {
  condo: Portfolio["condominiums"][number];
  units: Unit[];
  ownersForTarget: Owner[];
  sourceAfter: Portfolio;
  remap: OwnerRemap;
};

function ownerIdsOnUnits(units: Unit[]): Set<string> {
  const ids = new Set<string>();
  for (const unit of units) {
    for (const occupancy of unit.occupancies ?? []) {
      ids.add(occupancy.ownerId);
    }
  }
  return ids;
}

function remapUnitOccupancies(
  units: Unit[],
  clonedByOldId: Record<string, string>,
): Unit[] {
  if (Object.keys(clonedByOldId).length === 0) return units;
  return units.map((unit) => ({
    ...unit,
    occupancies: (unit.occupancies ?? []).map((occupancy) => ({
      ...occupancy,
      ownerId: clonedByOldId[occupancy.ownerId] ?? occupancy.ownerId,
    })),
  }));
}

/**
 * Extract one condominium from a portfolio for handoff.
 * Owners shared with other buildings are cloned (new ids) and remapped on moved units.
 */
export function slicePortfolioForHandoff(
  source: Portfolio,
  condominiumId: string,
  newOwnerId: () => string = () => crypto.randomUUID(),
): PortfolioSliceResult {
  const condo = source.condominiums.find((row) => row.id === condominiumId);
  if (!condo) throw new Error("condominiumNotFound");

  const units = source.units.filter((unit) => unit.condominiumId === condominiumId);
  const condoOwnerIds = ownerIdsOnUnits(units);

  const remainingUnits = source.units.filter(
    (unit) => unit.condominiumId !== condominiumId,
  );
  const remainingOwnerIds = ownerIdsOnUnits(remainingUnits);

  const movedOwnerIds: string[] = [];
  const clonedByOldId: Record<string, string> = {};
  const ownersForTarget: Owner[] = [];

  for (const owner of source.owners) {
    if (!condoOwnerIds.has(owner.id)) continue;
    if (remainingOwnerIds.has(owner.id)) {
      const nextId = newOwnerId();
      clonedByOldId[owner.id] = nextId;
      ownersForTarget.push({ ...owner, id: nextId });
    } else {
      movedOwnerIds.push(owner.id);
      ownersForTarget.push(owner);
    }
  }

  const remappedUnits = remapUnitOccupancies(units, clonedByOldId);

  const sourceAfter: Portfolio = {
    ...source,
    condominiums: source.condominiums.filter((row) => row.id !== condominiumId),
    units: remainingUnits,
    owners: source.owners.filter((owner) => remainingOwnerIds.has(owner.id)),
  };

  return {
    condo,
    units: remappedUnits,
    ownersForTarget,
    sourceAfter,
    remap: { movedOwnerIds, clonedByOldId },
  };
}

export function mergePortfolioSlice(
  target: Portfolio,
  slice: Pick<PortfolioSliceResult, "condo" | "units" | "ownersForTarget">,
): Portfolio {
  if (target.condominiums.some((row) => row.id === slice.condo.id)) {
    throw new Error("condominiumIdTaken");
  }
  const ownerIds = new Set(target.owners.map((owner) => owner.id));
  const owners = [...target.owners];
  for (const owner of slice.ownersForTarget) {
    if (ownerIds.has(owner.id)) {
      // Same id already on target — keep existing row.
      continue;
    }
    owners.push(owner);
    ownerIds.add(owner.id);
  }
  return {
    ...target,
    condominiums: [...target.condominiums, slice.condo],
    units: [...target.units, ...slice.units],
    owners,
    onboardingStep:
      target.onboardingStep === "complete" ? "complete" : target.onboardingStep,
  };
}

/** Map an owner id through the handoff remap (clone or keep). */
export function remapOwnerId(
  ownerId: string,
  remap: OwnerRemap,
): string {
  return remap.clonedByOldId[ownerId] ?? ownerId;
}
