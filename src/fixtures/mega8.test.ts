import { describe, expect, it } from "vitest";
import {
  mockAnnualBudgets,
  mockCondominiums,
  mockDomainOwners,
  mockQuotaPayments,
  mockUnits,
} from "./domain";
import { mockAssemblies } from "./assemblies";
import { mockBoardState } from "./board";
import { mockWorksState } from "./works";
import {
  MEGA8_CONDO_ID,
  MEGA8_MONTHS,
  MEGA8_MANDATE_ID,
  MEGA8_UNIT_COUNT,
  buildMega8Units,
  mega8Budget,
  mega8Occurrences,
} from "./mega8";
import { mockOccurrences } from "./domain";
import { sumPermillage } from "@/lib/portfolio/units";
import { collectableBudgetTotal } from "@/lib/finance/budget";

describe("Mega 8 demo fixtures", () => {
  it("registers the condominium with 51 units and an approved 2026 budget", () => {
    const condo = mockCondominiums.find((item) => item.id === MEGA8_CONDO_ID);
    expect(condo?.name).toBe("Edifício Mega 8");
    expect(condo?.numberOfUnits).toBe(MEGA8_UNIT_COUNT);
    expect(mega8Budget.status).toBe("approved");
    expect(
      mockAnnualBudgets.some(
        (budget) =>
          budget.condominiumId === MEGA8_CONDO_ID &&
          budget.year === 2026 &&
          budget.status === "approved",
      ),
    ).toBe(true);
  });

  it("seeds 51 fractions whose permillage sums to 1000", () => {
    const units = mockUnits.filter(
      (unit) => unit.condominiumId === MEGA8_CONDO_ID,
    );
    expect(units).toHaveLength(MEGA8_UNIT_COUNT);
    expect(sumPermillage(units)).toBe(1000);
    expect(sumPermillage(buildMega8Units())).toBe(1000);
  });

  it("gives every fraction an owner with a positive monthly quota", () => {
    const ownerIds = mockUnits
      .filter((unit) => unit.condominiumId === MEGA8_CONDO_ID)
      .map((unit) => unit.occupancies.find((item) => item.role === "owner")?.ownerId)
      .filter((id): id is string => Boolean(id));

    expect(new Set(ownerIds).size).toBe(MEGA8_UNIT_COUNT);

    const megaOwners = mockDomainOwners.filter((owner) =>
      ownerIds.includes(owner.id),
    );
    expect(megaOwners).toHaveLength(MEGA8_UNIT_COUNT);
    expect(megaOwners.every((owner) => owner.monthlyQuota > 0)).toBe(true);

    const annual = collectableBudgetTotal(mega8Budget);
    const monthlyPool = annual / 12;
    const summed = megaOwners.reduce((sum, owner) => sum + owner.monthlyQuota, 0);
    expect(Math.abs(summed - monthlyPool)).toBeLessThan(1);
  });

  it("issues six months of quotas for every Mega 8 owner", () => {
    const ownerIds = new Set(
      mockUnits
        .filter((unit) => unit.condominiumId === MEGA8_CONDO_ID)
        .flatMap((unit) =>
          unit.occupancies
            .filter((item) => item.role === "owner")
            .map((item) => item.ownerId),
        ),
    );
    const rows = mockQuotaPayments.filter((quota) => ownerIds.has(quota.ownerId));
    expect(rows).toHaveLength(MEGA8_UNIT_COUNT * MEGA8_MONTHS.length);
    expect(
      MEGA8_MONTHS.every((month) =>
        rows.some((quota) => quota.monthYear === month),
      ),
    ).toBe(true);
    expect(rows.some((quota) => quota.status === "overdue")).toBe(true);
    expect(rows.some((quota) => quota.status === "pending")).toBe(true);
    expect(rows.some((quota) => quota.status === "paid")).toBe(true);
  });

  it("seeds assemblies, board, occurrences and works for Mega 8", () => {
    expect(
      mockAssemblies.filter((item) => item.condominiumId === MEGA8_CONDO_ID),
    ).toHaveLength(2);
    expect(
      mockBoardState().mandates.some((mandate) => mandate.id === MEGA8_MANDATE_ID),
    ).toBe(true);
    expect(
      mockOccurrences.filter((item) => item.condominiumId === MEGA8_CONDO_ID),
    ).toEqual(mega8Occurrences);
    const works = mockWorksState();
    expect(
      works.projects.filter((project) => project.condominiumId === MEGA8_CONDO_ID),
    ).toHaveLength(2);
    expect(
      works.interventions.filter(
        (item) => item.condominiumId === MEGA8_CONDO_ID,
      ).length,
    ).toBeGreaterThan(0);
  });
});
