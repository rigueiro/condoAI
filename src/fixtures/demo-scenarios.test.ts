import { describe, expect, it } from "vitest";
import {
  mockCondominiums,
  mockDomainOwners,
  mockQuotaPayments,
  mockUnits,
} from "./domain";
import { DEMO_UNIT_COUNTS } from "./portfolio-density";
import { buildDemoCollections, buildDemoPortfolio } from "@/lib/server/demo";
import { sumPermillage } from "@/lib/portfolio/units";
import {
  buildCollectionFromPortfolio,
  condoStatsResolver,
} from "@/lib/portfolio/mappers";

describe("demo scenario catalog", () => {
  it("keeps numberOfUnits aligned with seeded fractions for condos 1–5", () => {
    for (const [condoId, expected] of Object.entries(DEMO_UNIT_COUNTS)) {
      const condo = mockCondominiums.find((item) => item.id === condoId);
      const units = mockUnits.filter((unit) => unit.condominiumId === condoId);
      expect(condo?.numberOfUnits).toBe(expected);
      expect(units).toHaveLength(expected);
      expect(sumPermillage(units)).toBe(1000);
    }
  });

  it("covers occupancy and fraction-type scenarios", () => {
    expect(
      mockUnits.some((unit) => (unit.occupancies ?? []).length === 0),
    ).toBe(true);
    expect(
      mockUnits.some((unit) =>
        (unit.occupancies ?? []).some((item) => item.role === "tenant"),
      ),
    ).toBe(true);
    expect(
      mockUnits.some((unit) =>
        (unit.occupancies ?? []).some((item) => item.role === "representative"),
      ),
    ).toBe(true);
    expect(mockUnits.some((unit) => unit.type === "shop")).toBe(true);
    expect(mockUnits.some((unit) => unit.type === "garage")).toBe(true);
    expect(mockUnits.some((unit) => unit.type === "parking")).toBe(true);
  });

  it("seeds partial, disputed, agreement and debt certificate cases", () => {
    expect(
      mockQuotaPayments.some(
        (quota) => quota.status === "partial" && (quota.paidAmount ?? 0) > 0,
      ),
    ).toBe(true);
    expect(mockQuotaPayments.some((quota) => quota.disputed === true)).toBe(
      true,
    );

    const collections = buildDemoCollections();
    expect(collections.agreements.some((row) => row.status === "active")).toBe(
      true,
    );
    expect(collections.certificates.length).toBeGreaterThan(0);
    expect(
      collections.certificates[0]?.ownerId === "1" ||
        collections.certificates[0]?.totalDue > 0,
    ).toBe(true);
  });

  it("produces non-trivial live condo stats without UI mocks", () => {
    const portfolio = buildDemoPortfolio();
    const collections = buildDemoCollections();
    const statsFor = condoStatsResolver(portfolio, collections.quotas);
    for (const condo of portfolio.condominiums) {
      if (condo.id === "3") {
        // Sparse history still has owners with positive fees once occupied.
        const stats = statsFor(condo);
        expect(stats.averageFee).toBeGreaterThan(0);
        continue;
      }
      const stats = statsFor(condo);
      expect(stats.averageFee).toBeGreaterThan(0);
      expect(stats.occupiedUnits).toBeGreaterThan(0);
      expect(stats.collectionRate).toBeGreaterThan(0);
      expect(stats.collectionRate).toBeLessThanOrEqual(100);
    }

    const summary = buildCollectionFromPortfolio(
      portfolio,
      collections.quotas,
    );
    expect(summary.currentMonth.totalProperties).toBe(
      portfolio.condominiums.length,
    );
    expect(summary.currentMonth.totalTarget).toBeGreaterThan(0);
    expect(summary.propertyBreakdown.every((row) => row.unitsCount > 0)).toBe(
      true,
    );
  });

  it("keeps Ana (owner 1) as the portal messy-account fixture", () => {
    const ana = mockDomainOwners.find((owner) => owner.id === "1");
    expect(ana?.contacts.email).toBe("ana.martins@email.pt");
    const anaQuotas = mockQuotaPayments.filter(
      (quota) => quota.ownerId === "1" && quota.id.startsWith("q-c1-"),
    );
    expect(anaQuotas.some((quota) => quota.status === "overdue")).toBe(true);
    expect(anaQuotas.some((quota) => quota.status === "partial")).toBe(true);
    expect(anaQuotas.some((quota) => quota.disputed === true)).toBe(true);
  });
});
