import type { Organization } from "@/app/[locale]/account/types";
import type { Condominium, Owner, Unit } from "@/types";
import {
  EMPTY_PORTFOLIO,
  type OnboardingStep,
  type Portfolio,
} from "./types";
import {
  upsertOwnerInMemory,
  removeOwnerInMemory,
  upsertUnitInMemory,
  removeUnitInMemory,
  removeCondominiumInMemory,
  upsertCondominiumInMemory,
} from "./mutations";
import { migratePortfolioOccupancy } from "./occupancy";
import type { OccupancyLink } from "./occupancy";

export {
  upsertCondominiumInMemory,
  removeCondominiumInMemory,
  upsertOwnerInMemory,
  removeOwnerInMemory,
  upsertUnitInMemory,
  removeUnitInMemory,
} from "./mutations";

/**
 * @deprecated Browser portfolio persistence is quarantined — providers use the
 * server store via `/api/portfolio`. These helpers remain for one-off migration
 * reads only; do not write from product UI.
 */
const STORAGE_PREFIX = "condoai.portfolio.";

const isBrowser = (): boolean => typeof window !== "undefined";

function storageKey(email: string): string {
  return `${STORAGE_PREFIX}${email.trim().toLowerCase()}`;
}

function normalizeCondominium(condo: Condominium): Condominium {
  return {
    ...condo,
    buildingType: condo.buildingType ?? "mid-rise",
    status: condo.status ?? "active",
    commonAreas: condo.commonAreas ?? [],
  };
}

export function readPortfolio(email: string): Portfolio {
  if (!isBrowser()) return { ...EMPTY_PORTFOLIO };
  try {
    const raw = window.localStorage.getItem(storageKey(email));
    if (!raw) return { ...EMPTY_PORTFOLIO };
    const parsed = JSON.parse(raw) as Portfolio;
    return migratePortfolioOccupancy({
      organization: parsed.organization ?? null,
      condominiums: (parsed.condominiums ?? []).map(normalizeCondominium),
      units: parsed.units ?? [],
      owners: parsed.owners ?? [],
      onboardingStep: parsed.onboardingStep ?? 1,
    });
  } catch {
    window.localStorage.removeItem(storageKey(email));
    return { ...EMPTY_PORTFOLIO };
  }
}

export function writePortfolio(email: string, portfolio: Portfolio): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(storageKey(email), JSON.stringify(portfolio));
}

export function saveOrganization(
  email: string,
  organization: Organization,
): Portfolio {
  const current = readPortfolio(email);
  const next: Portfolio = {
    ...current,
    organization,
    onboardingStep:
      current.onboardingStep === "complete" ? "complete" : 2,
  };
  writePortfolio(email, next);
  return next;
}

export function saveFirstCondominium(
  email: string,
  condominium: Condominium,
): Portfolio {
  const current = readPortfolio(email);
  const next: Portfolio = {
    ...current,
    condominiums: [condominium],
    units: [],
    owners: [],
    onboardingStep:
      current.onboardingStep === "complete" ? "complete" : 3,
  };
  writePortfolio(email, next);
  return next;
}

export function applyImport(
  email: string,
  units: Unit[],
  owners: Owner[],
): Portfolio {
  const current = readPortfolio(email);
  const condo = current.condominiums[0];
  const condominiums =
    condo != null
      ? [
          {
            ...condo,
            numberOfUnits: Math.max(condo.numberOfUnits, units.length),
          },
        ]
      : current.condominiums;

  const next: Portfolio = {
    ...current,
    condominiums,
    units,
    owners,
  };
  writePortfolio(email, next);
  return next;
}

export function completeOnboarding(email: string): Portfolio {
  const current = readPortfolio(email);
  const next: Portfolio = {
    ...current,
    onboardingStep: "complete" as OnboardingStep,
  };
  writePortfolio(email, next);
  return next;
}

export function setOnboardingStep(
  email: string,
  step: OnboardingStep,
): Portfolio {
  const current = readPortfolio(email);
  const next: Portfolio = { ...current, onboardingStep: step };
  writePortfolio(email, next);
  return next;
}

export function upsertCondominium(
  email: string,
  condominium: Condominium,
): Portfolio {
  const current = readPortfolio(email);
  const next = upsertCondominiumInMemory(current, condominium);
  writePortfolio(email, next);
  return next;
}

export function removeCondominium(
  email: string,
  condominiumId: string,
): Portfolio {
  const current = readPortfolio(email);
  const next = removeCondominiumInMemory(current, condominiumId);
  writePortfolio(email, next);
  return next;
}

export function upsertOwner(
  email: string,
  owner: Owner,
  occupancies?: OccupancyLink[],
): Portfolio {
  const current = readPortfolio(email);
  const next = upsertOwnerInMemory(current, owner, occupancies);
  writePortfolio(email, next);
  return next;
}

export function removeOwner(email: string, ownerId: string): Portfolio {
  const current = readPortfolio(email);
  const next = removeOwnerInMemory(current, ownerId);
  writePortfolio(email, next);
  return next;
}

export function upsertUnit(email: string, unit: Unit): Portfolio {
  const current = readPortfolio(email);
  const next = upsertUnitInMemory(current, unit);
  writePortfolio(email, next);
  return next;
}

export function removeUnit(email: string, unitId: string): Portfolio {
  const current = readPortfolio(email);
  const next = removeUnitInMemory(current, unitId);
  writePortfolio(email, next);
  return next;
}
