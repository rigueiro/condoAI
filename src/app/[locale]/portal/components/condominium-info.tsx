"use client";

import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import Icon from "@/components/icon";
import { useFormatCurrency } from "@/hooks/use-format-currency";
import type { PortalBankAccount, PortalCondominiumInfo } from "@/lib/memberships";

function accountTitle(
  account: PortalBankAccount,
  labelFor: (purpose: "current" | "reserve") => string,
  fallback: string,
): string {
  if (account.purpose === "other") return account.purposeLabel || fallback;
  return labelFor(account.purpose);
}

function CopyIbanButton({ iban }: { iban: string }) {
  const t = useTranslations("portal.condominium");
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    const text = iban.replace(/\s+/g, "");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }, [iban]);

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
        copied
          ? "border-success-100 bg-success-50 text-success"
          : "border-border-light bg-surface text-text-secondary hover:border-primary-100 hover:text-primary"
      }`}
      aria-label={t("copyIban")}
    >
      <Icon name={copied ? "Check" : "Copy"} size={13} aria-hidden="true" />
      {copied ? t("copied") : t("copyIban")}
    </button>
  );
}

function DetailRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  if (!value) return null;
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-text-secondary">{label}</dt>
      <dd
        className={`text-sm font-medium text-text-primary ${
          mono ? "font-mono tabular-nums" : ""
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

export default function CondominiumInfo({
  info,
}: {
  info: PortalCondominiumInfo;
}) {
  const t = useTranslations("portal.condominium");
  const { formatCurrency } = useFormatCurrency();

  return (
    <section
      aria-labelledby="condominium-info-title"
      className="rounded-xl border border-border-light bg-surface p-5 shadow-card"
    >
      <h2
        id="condominium-info-title"
        className="flex items-center gap-2 text-sm font-semibold text-text-primary"
      >
        <Icon
          name="Building2"
          size={16}
          aria-hidden="true"
          className="text-text-secondary"
        />
        {t("title")}
      </h2>

      <div className="mt-4">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
          {t("bankAccounts")}
        </h3>
        {info.bankAccounts.length === 0 ? (
          <p className="mt-2 text-sm text-text-secondary">{t("bankEmpty")}</p>
        ) : (
          <ul className="mt-2.5 space-y-2.5">
            {info.bankAccounts.map((account) => (
              <li
                key={`${account.bank}-${account.iban}`}
                className="rounded-lg border border-border-light bg-secondary-50/60 p-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-text-primary">
                      {accountTitle(
                        account,
                        (purpose) => t(`accountPurposes.${purpose}`),
                        t("bankUnknown"),
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-text-secondary">
                      {account.bank || t("bankUnknown")}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold tabular-nums text-text-primary">
                    {formatCurrency(account.balance)}
                  </p>
                </div>
                <p className="mt-2 break-all font-mono text-xs tabular-nums text-text-secondary">
                  {account.iban}
                </p>
                <div className="mt-2">
                  <CopyIbanButton iban={account.iban} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <dl className="mt-5 grid grid-cols-1 gap-3 border-t border-border-light pt-4 sm:grid-cols-2 lg:grid-cols-1">
        <DetailRow label={t("taxId")} value={info.taxId} mono />
        <DetailRow
          label={t("propertyRegistryNumber")}
          value={info.propertyRegistryNumber}
          mono
        />
        <div className="sm:col-span-2 lg:col-span-1">
          <DetailRow label={t("address")} value={info.address} />
        </div>
      </dl>
    </section>
  );
}
