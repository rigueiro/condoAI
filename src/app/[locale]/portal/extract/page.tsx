"use client";

import { useTranslations } from "next-intl";
import CurrentAccountExtract from "@/app/[locale]/owners-management/components/current-account-extract";
import type { LedgerMovement } from "@/lib/collections";
import type { OwnerQuota } from "@/lib/collections/quota-progress";
import PortalShell from "../components/portal-shell";
import ChargeSummary from "../components/charge-summary";
import QuotaProgress from "../components/quota-progress";
import PageState from "../components/page-state";
import { usePortalCondo, usePortalFetch } from "../components/use-portal-condo";

type ExtractResponse = {
  movements: LedgerMovement[];
  quotas: OwnerQuota[];
  ownerName: string;
  unitLabel: string;
  condominiumName: string;
};

export default function PortalExtractPage() {
  const t = useTranslations("portal");
  const { condominiumId } = usePortalCondo();
  const { data, error, loading } = usePortalFetch<ExtractResponse>(
    condominiumId
      ? `/api/portal/extract?condominiumId=${encodeURIComponent(condominiumId)}`
      : null,
  );

  return (
    <PortalShell title={t("extract.title")} subtitle={t("extract.subtitle")}>
      {loading ? (
        <PageState kind="loading" />
      ) : error === "extractUnavailable" || error === "forbidden" ? (
        <PageState kind="empty" message={t("extract.unavailable")} />
      ) : error ? (
        <PageState kind="error" />
      ) : data ? (
        <div className="space-y-4">
          <QuotaProgress quotas={data.quotas} />
          <ChargeSummary movements={data.movements} />
          <CurrentAccountExtract
            movements={data.movements}
            ownerName={data.ownerName}
            unitLabel={data.unitLabel}
            condominiumName={data.condominiumName}
          />
        </div>
      ) : null}
    </PortalShell>
  );
}
