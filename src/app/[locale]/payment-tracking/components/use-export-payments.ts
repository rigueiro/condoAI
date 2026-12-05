"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { downloadCsv } from "@/lib/export-csv";
import { usePaymentMethodLabel } from "@/lib/collections/payment-methods";
import type { PaymentRow } from "@/lib/collections";

function statusLabelKey(payment: PaymentRow): string {
  if (payment.quotaStatus === "overdue" || payment.status === "failed") {
    return "overdue";
  }
  if (payment.quotaStatus === "partial") return "partial";
  if (payment.quotaStatus === "paid" || payment.status === "completed") {
    return "paid";
  }
  if (payment.status === "disputed") return "disputed";
  return "pending";
}

/** Returns a function that downloads payment rows as a CSV file. */
export function useExportPayments() {
  const t = useTranslations("paymentTracking.export");
  const tStatus = useTranslations("paymentTracking.status");
  const translateMethod = usePaymentMethodLabel();

  return useCallback(
    (payments: PaymentRow[], filename = "payments-export.csv") => {
      const headers = [
        t("csvHeaders.date"),
        t("csvHeaders.owner"),
        t("csvHeaders.property"),
        t("csvHeaders.unit"),
        t("csvHeaders.amount"),
        t("csvHeaders.openAmount"),
        t("csvHeaders.method"),
        t("csvHeaders.status"),
        t("csvHeaders.receipt"),
        t("csvHeaders.month"),
        t("csvHeaders.quotaId"),
      ];
      const rows = payments.map((payment) => [
        payment.date,
        payment.ownerName,
        payment.property,
        payment.unit,
        payment.amount,
        payment.openAmount ?? payment.amount,
        translateMethod(payment.paymentMethod),
        tStatus(statusLabelKey(payment)),
        payment.receiptNumber,
        payment.monthYear ?? "",
        payment.quotaId,
      ]);
      downloadCsv(headers, rows, filename);
    },
    [t, tStatus, translateMethod],
  );
}
