import { describe, expect, it } from "vitest";
import { EMPTY_OPERATIONS } from "./types";
import { renewContract } from "./storage";

describe("renewContract", () => {
  it("extends endDate by one year", () => {
    const next = renewContract(
      {
        ...EMPTY_OPERATIONS,
        contracts: [
          {
            id: "c1",
            condominiumId: "condo-1",
            vendorId: "v1",
            service: "Elevadores",
            monthlyValue: 120,
            startDate: "2024-01-01",
            endDate: "2026-02-28",
            document: null,
          },
        ],
      },
      "c1",
    );

    expect(next.contracts[0]?.endDate).toBe("2027-02-28");
  });

  it("leaves open-ended contracts unchanged", () => {
    const state = {
      ...EMPTY_OPERATIONS,
      contracts: [
        {
          id: "c2",
          condominiumId: "condo-1",
          vendorId: "v1",
          service: "Limpeza",
          monthlyValue: 800,
          startDate: "2024-01-01",
          endDate: null,
          document: null,
        },
      ],
    };

    expect(renewContract(state, "c2")).toEqual(state);
  });
});
