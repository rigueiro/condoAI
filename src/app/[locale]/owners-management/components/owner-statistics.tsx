"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { useFormatCurrency } from "@/hooks/use-format-currency";
import type { OwnerRow } from "./types";

/** Slim KPI strip: four numbers, no secondary cards. */
function OwnerStatistics({ owners }: { owners: OwnerRow[] }) {
  const t = useTranslations("ownersManagement.stats");
  const { formatCurrency } = useFormatCurrency();

  const totalOwners = owners.length;
  const currentPayments = owners.filter(
    (row) => row.paymentStatus === "current",
  ).length;
  const overduePayments = owners.filter(
    (row) => row.paymentStatus === "overdue",
  ).length;
  const complianceRate =
    totalOwners > 0 ? Math.round((currentPayments / totalOwners) * 100) : 0;
  const totalOutstanding = owners.reduce(
    (sum, row) => sum + row.currentBalance,
    0,
  );

  const stats = [
    { label: t("totalOwners"), value: String(totalOwners), tone: "" },
    {
      label: t("paymentCompliance"),
      value: `${complianceRate}%`,
      tone: "",
    },
    {
      label: t("outstandingBalance"),
      value: formatCurrency(totalOutstanding),
      tone: totalOutstanding > 0 ? "text-error" : "",
    },
    {
      label: t("overdueOwners"),
      value: String(overduePayments),
      tone: overduePayments > 0 ? "text-error" : "",
    },
  ];

  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="rounded-lg border border-border-light bg-surface px-5 py-4"
        >
          <dt className="text-sm text-text-secondary">{stat.label}</dt>
          <dd
            className={`mt-1 text-2xl font-semibold tabular-nums ${stat.tone || "text-text-primary"}`}
          >
            {stat.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default OwnerStatistics;
