"use client";

import React from "react";
import { useTranslations } from "next-intl";
import StatCard from "@/components/ui/stat-card";
import { useFormatCurrency } from "@/hooks/use-format-currency";
import type { OwnerRow } from "./types";

/** Slim KPI strip: four numbers, no secondary cards. */
function OwnerStatistics({
  owners,
  loading = false,
}: {
  owners: OwnerRow[];
  loading?: boolean;
}) {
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

  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatCard label={t("totalOwners")} value={loading ? "—" : totalOwners} />
      <StatCard
        label={t("paymentCompliance")}
        value={loading ? "—" : `${complianceRate}%`}
      />
      <StatCard
        label={t("outstandingBalance")}
        value={loading ? "—" : formatCurrency(totalOutstanding)}
        tone={!loading && totalOutstanding > 0 ? "error" : "default"}
      />
      <StatCard
        label={t("overdueOwners")}
        value={loading ? "—" : overduePayments}
        tone={!loading && overduePayments > 0 ? "error" : "default"}
      />
    </dl>
  );
}

export default OwnerStatistics;
