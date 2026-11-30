"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { downloadCsv } from "@/lib/export-csv";
import type { OwnerRow } from "./types";

/** Returns a function that downloads the given owner rows as a CSV file. */
export function useExportOwners() {
  const t = useTranslations("ownersManagement.stats");
  const tStatus = useTranslations("ownersManagement.status");

  return useCallback(
    (owners: OwnerRow[], filename = "owners-export.csv") => {
      const headers = [
        t("csvHeaders.name"),
        t("csvHeaders.email"),
        t("csvHeaders.phone"),
        t("csvHeaders.unit"),
        t("csvHeaders.property"),
        t("csvHeaders.paymentStatus"),
        t("csvHeaders.currentBalance"),
        t("csvHeaders.monthlyFee"),
        t("csvHeaders.lastPayment"),
        t("csvHeaders.joinDate"),
      ];
      const rows = owners.map((row) => [
        row.owner.fullName,
        row.owner.contacts.email,
        row.owner.contacts.phone,
        row.unitLabel,
        row.condominiumName,
        row.paymentStatus ? tStatus(row.paymentStatus) : "",
        row.currentBalance,
        row.owner.monthlyQuota,
        row.lastPayment,
        String(row.owner.entryDate).slice(0, 10),
      ]);
      downloadCsv(headers, rows, filename);
    },
    [t, tStatus],
  );
}
