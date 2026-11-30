import { describe, expect, it } from "vitest";
import { isCondominiumIdTaken } from "./condominium-ids";

const portfolios = {
  "a@example.com": { condominiums: [{ id: "c-1" }, { id: "c-2" }] },
  "b@example.com": { condominiums: [{ id: "c-3" }] },
} as unknown as Parameters<typeof isCondominiumIdTaken>[0];

describe("isCondominiumIdTaken", () => {
  it("allows a workspace to reuse its own ids", () => {
    expect(isCondominiumIdTaken(portfolios, "a@example.com", "c-1")).toBe(false);
  });

  it("rejects ids used by another workspace", () => {
    expect(isCondominiumIdTaken(portfolios, "a@example.com", "c-3")).toBe(true);
  });

  it("allows brand new ids", () => {
    expect(isCondominiumIdTaken(portfolios, "a@example.com", "new")).toBe(false);
  });

  it("rejects reserved (demo) ids for every workspace", () => {
    const reserved = new Set(["1", "2"]);
    expect(isCondominiumIdTaken(portfolios, "a@example.com", "1", reserved)).toBe(true);
  });

  it("tolerates portfolios without a condominiums list", () => {
    const sparse = { "x@example.com": {} } as unknown as Parameters<
      typeof isCondominiumIdTaken
    >[0];
    expect(isCondominiumIdTaken(sparse, "a@example.com", "c-1")).toBe(false);
  });
});
