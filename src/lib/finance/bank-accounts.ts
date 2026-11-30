import type { BankAccount, BankAccountPurpose } from "@/types";

export const BANK_ACCOUNT_PURPOSES = ["current", "reserve", "other"] as const;

const PURPOSE_ORDER: Record<BankAccountPurpose, number> = {
  current: 0,
  reserve: 1,
  other: 2,
};

export function isBankAccountPurpose(
  value: unknown,
): value is BankAccountPurpose {
  return (
    value === "current" || value === "reserve" || value === "other"
  );
}

/** Accounts saved before purposes existed count as the operating account. */
export function normalizeBankAccount(account: BankAccount): BankAccount {
  const purpose = isBankAccountPurpose(account.purpose)
    ? account.purpose
    : "current";
  const label = account.purposeLabel?.trim() || null;
  const purposeLabel = purpose === "other" ? label : null;
  if (account.purpose === purpose && account.purposeLabel === purposeLabel) {
    return account;
  }
  return { ...account, purpose, purposeLabel };
}

export function compareBankAccounts(a: BankAccount, b: BankAccount): number {
  const byPurpose =
    PURPOSE_ORDER[isBankAccountPurpose(a.purpose) ? a.purpose : "current"] -
    PURPOSE_ORDER[isBankAccountPurpose(b.purpose) ? b.purpose : "current"];
  if (byPurpose !== 0) return byPurpose;
  const byLabel = (a.purposeLabel ?? "").localeCompare(b.purposeLabel ?? "", "pt");
  if (byLabel !== 0) return byLabel;
  return a.bank.localeCompare(b.bank, "pt") || a.iban.localeCompare(b.iban, "pt");
}
