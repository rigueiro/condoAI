import { describe, expect, it } from "vitest";
import type { BankAccount } from "@/types";
import { compareBankAccounts, normalizeBankAccount } from "./bank-accounts";

function account(partial: Partial<BankAccount> & Pick<BankAccount, "id">): BankAccount {
  return {
    condominiumId: "1",
    bank: "Millennium BCP",
    iban: partial.id,
    currentBalance: 0,
    purpose: "current",
    purposeLabel: null,
    ...partial,
  };
}

describe("normalizeBankAccount", () => {
  it("treats an account saved before purposes as the operating account", () => {
    const legacy = {
      id: "ba1",
      condominiumId: "1",
      bank: "Millennium BCP",
      iban: "PT50",
      currentBalance: 100,
    } as BankAccount;
    expect(normalizeBankAccount(legacy).purpose).toBe("current");
    expect(normalizeBankAccount(legacy).purposeLabel).toBeNull();
  });

  it("keeps the justification only on an other account", () => {
    expect(
      normalizeBankAccount(
        account({
          id: "ba-reserve",
          purpose: "reserve",
          purposeLabel: "não devia ficar",
        }),
      ).purposeLabel,
    ).toBeNull();
    expect(
      normalizeBankAccount(
        account({
          id: "ba-works",
          purpose: "other",
          purposeLabel: "  Obra da cobertura  ",
        }),
      ).purposeLabel,
    ).toBe("Obra da cobertura");
  });
});

describe("compareBankAccounts", () => {
  it("lists the operating account, then the reserve, then named accounts", () => {
    const works = account({
      id: "works",
      purpose: "other",
      purposeLabel: "Obra da cobertura",
    });
    const reserve = account({ id: "reserve", purpose: "reserve" });
    const current = account({ id: "current", purpose: "current" });
    expect([works, reserve, current].sort(compareBankAccounts).map((item) => item.id)).toEqual([
      "current",
      "reserve",
      "works",
    ]);
  });
});
